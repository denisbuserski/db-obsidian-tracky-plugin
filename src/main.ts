import { Plugin, ItemView, TFile, TFolder, getAllTags, Notice, WorkspaceLeaf } from 'obsidian';
import {
	VIEW_TYPE,
	ROOT,
	BACKLOG,
	WORK,
	ARCHIVE,
	TEMPLATE,
	STATUS_OPEN,
	STATUS_IN_PROGRESS,
	STATUS_DONE,
	STATUS_STAGE,
	TAG_DONE,
	TAG_ARCHIVE,
	TAG_STAGE,
	TEMPLATE_CONTENT,
	ARCHIVE_BASE,
	ARCHIVE_BASE_CONTENT,
	COLUMNS,
	DOW_NAMES
} from './constants';
import {TrackyTask} from "./task";


/**
 * Works out which dashboard column a task belongs in.
 *
 * Both the status property and the tag can place a task. If they disagree, the lower stage wins, so a task is never
 * shown further along than either source says. Returns -1 when the task is not a valid board task - The status is not
 * one of the known values, or the task has none of the to-do, in-progress, or done tags. Such tasks are left off the
 * board.
 *
 * Example: Status "Done" with tag "#tracky-task-to-do" gives 0 (TO DO).
 *
 * @param status The task's tracky.task-status value.
 * @param tags The task's tags, lowercased and with the leading "#".
 * @returns 0 (TO DO), 1 (IN PROGRESS), 2 (DONE), or -1 if the task is not valid.
 */
function getStage(status: string, tags: string[]): number {
	const statusStage = STATUS_STAGE[status];
	const tagStages: number[] = [];
	for (const [tag, stage] of Object.entries(TAG_STAGE)) {
		if (tags.includes(tag)) {
			tagStages.push(stage);
		}
	}

	if (statusStage === undefined || tagStages.length === 0) {
		return -1;
	}

	return Math.min(statusStage, ...tagStages);
}

/**
 * Converts a date string to its short weekday name.
 *
 * Only the first 10 characters ("YYYY-MM-DD") are used, so a value with a time suffix still works. Values that do not
 * split into year, month, and day, such as "Mon", are returned unchanged. Impossible dates such as "2026-02-31" are
 * not rejected. JavaScript rolls them over to the next valid date, so the weekday of that date is returned.
 *
 * Example: "2026-11-30" -> "Mon"
 *
 * @param value A date string in "YYYY-MM-DD" format.
 * @returns The weekday from DOW_NAMES ("Mon" to "Sun"), or "value" if it cannot be parsed.
 */
function toDayOfWeek(value: string): string {
	const parts = value.slice(0, 10).split("-"); // "2026-12-01" -> ["2026", "12", "01"]
	if (parts.length !== 3) {
		return value; // Not a date, return as-is
	}

	const year = Number(parts[0]);
	const month = Number(parts[1]);
	const day = Number(parts[2]);

	const date = new Date(year, month - 1, day);
	if (isNaN(date.getTime())) {
		return value;
	}

	return DOW_NAMES[date.getDay()] ?? value;
}

/**
 * Returns true when a task's mandatory date is urgent - Overdue, due today, or due within the next 3 days. The day
 * count is calendar days, not 24-hour periods, so it stays correct across daylight saving time changes. A value that
 * is not a valid date returns false.
 *
 * Example: If today is Monday, a Thursday deadline is urgent (3 days left), and a Friday deadline is not (4 days left).
 *
 * @param value A date string in "YYYY-MM-DD" format.
 * @returns True if the deadline is at most 3 days away (including overdue), otherwise false.
 */
function isDueSoon(value: string): boolean {
	const parts = value.slice(0, 10).split("-");
	if (parts.length !== 3) {
		return false;
	}

	const year = Number(parts[0]);
	const month = Number(parts[1]);
	const day = Number(parts[2]);

	const deadline = new Date(year, month - 1, day);
	if (isNaN(deadline.getTime())) {
		return false;
	}

	const today = new Date();
	today.setHours(0, 0, 0, 0); // Today at midnight

	const msPerDay = 24 * 60 * 60 * 1000;
	const daysLeft = Math.round((deadline.getTime() - today.getTime()) / msPerDay);

	return daysLeft <= 3;
}


/**
 * The Tracky dashboard view - A 3 column board (TO DO, IN PROGRESS, DONE) that shows the tasks in Work-dir.
 *
 * Each card can be clicked to open its task. Cards can be dragged to another column, which updates the task's status
 * and tag through "setTaskColumn()". The board is redrawn by "render()", which the plugin calls whenever the vault or
 * task metadata changes.
 */
class TrackyView extends ItemView {
	plugin: TrackyPlugin;

	constructor(leaf: WorkspaceLeaf, plugin: TrackyPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

    getViewType() { return VIEW_TYPE; }
    getDisplayText() { return "Tracky"; }
    getIcon() { return "kanban-square"; }
    async onOpen() { this.contentEl.addClass("tracky-view"); this.render(); }

    render() {
        const element = this.contentEl;

        element.empty();
        element.createEl("h2", {
			text: "Tracky",
			cls: "tracky-title"
		});

		const board = element.createDiv("tracky-board");
		board.style.display = "grid";
		board.style.gridTemplateColumns = "repeat(3, minmax(240px, 1fr))";
		board.style.gap = "16px";
		board.style.alignItems = "start";

        const tasks = this.plugin.getBoardTasks();

        for (const column of COLUMNS) {
            const columnElement = board.createDiv("tracky-column");
			const stage = COLUMNS.indexOf(column);

			columnElement.addEventListener("dragover", (e) => {
				e.preventDefault();
				columnElement.addClass("tracky-drop");
			});
			columnElement.addEventListener("dragleave", (e) => {
				if (!columnElement.contains(e.relatedTarget as Node)) {
					columnElement.removeClass("tracky-drop");
				}
			});
			columnElement.addEventListener("drop", async (e) => {
				e.preventDefault();
				columnElement.removeClass("tracky-drop");
				const path = e.dataTransfer?.getData("text/plain");
				const file = path ? this.app.vault.getAbstractFileByPath(path) : null;
				if (file instanceof TFile) {
					await this.plugin.setTaskColumn(file, stage);
				}
			});

			const taskItems = tasks.filter((task) => task.stage === COLUMNS.indexOf(column));

            const head = columnElement.createDiv("tracky-column-header");
            head.createSpan({ text: column.title });
            head.createSpan({
				text: String(taskItems.length),
				cls: "tracky-count"
			});

            const list = columnElement.createDiv("tracky-cards");
            for (const task of taskItems) {
                const card = list.createDiv("tracky-card");
				card.setAttr("draggable", "true");
				card.addEventListener("click", () => this.app.workspace.getLeaf("tab").openFile(task.file)); // Open the task, if you click it from the dashboard
				card.addEventListener("dragstart", (e) => {
					e.dataTransfer?.setData("text/plain", task.file.path);
					card.addClass("tracky-dragging");
				});
				card.addEventListener("dragend", () => card.removeClass("tracky-dragging"));
                card.createDiv({
					text: task.file.basename,
					cls: "tracky-card-title"
				});

				const body = card.createDiv("tracky-card-body");
				const fields = body.createDiv("tracky-card-fields");

				this.addRow(fields, "Priority", task.priority, "priority");
				this.addRow(fields, "Status", task.status, "status");
				this.addRow(fields, "Mandatory date", task.date, "date");
				this.addRow(fields, "Mandatory DOW", task.dow);

				if (task.description) {
					body.createDiv({
						text: task.description,
						cls: "tracky-card-desc"
					});
				}
            }
        }
    }

	/**
	 * Adds one labelled property row to a dashboard card.
	 */
	addRow(card: HTMLElement, label: string, value: string, kind?: "priority" | "status" | "date"): void {
		const row = card.createDiv("tracky-row");
		row.createSpan({
			text: label,
			cls: "tracky-label"
		});

		const valueElement = row.createSpan({
			text: value || "—",
			cls: "tracky-value"
		});

		if (!value) {
			return;
		}

		if (kind === "priority" || kind === "status") {
			const key = value.toLowerCase().replace(/_/g, "-");
			valueElement.addClass("tracky-pill", `tracky-${kind}-${key}`);
		} else if (kind === "date" && isDueSoon(value)) {
			valueElement.addClass("tracky-pill", "tracky-date-urgent");
		}
	}
}

/**
 * The Tracky plugin entry point. Obsidian creates one instance when the plugin loads.
 *
 * On load it registers the dashboard view, the ribbon icon, and the commands. When the workspace is ready, it creates
 * the Tracky folders and files, sets the property types, and updates the day-of-week property on existing tasks. It
 * then checks for finished tasks to archive, and it keeps the dashboard and day-of-week values up to date as files
 * change. An interval runs the archive check every minute.
 */
export default class TrackyPlugin extends Plugin {

	async onload() {
		this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new TrackyView(leaf, this));

		this.addRibbonIcon("kanban-square", "Open Tracky", () => this.activateView());
		this.addCommand({
			id: "open-tracky",
			name: "Open Tracky dashboard",
			callback: () => this.activateView(),
		});

		this.app.workspace.onLayoutReady(async () => {
			await this.ensureStructure();
			for (const file of [...this.listMarkdownFiles(BACKLOG), ...this.listMarkdownFiles(WORK)]) {
				await this.syncDayOfWeek(file);
			}

			await this.checkArchive();
			this.refreshViews();

			this.registerEvent(this.app.metadataCache.on("changed", async (file) => {
				if (file.path.startsWith(ROOT + "/")) {
					await this.syncDayOfWeek(file);
				}

				this.refreshViews();
			}));

			this.registerEvent(this.app.vault.on("create", () => this.refreshViews()));
			this.registerEvent(this.app.vault.on("delete", () => this.refreshViews()));
			this.registerEvent(this.app.vault.on("rename", () => this.refreshViews()));

			// Archive scheduler: Checks every minute
			this.registerInterval(window.setInterval(() => this.checkArchive(), 60 * 1000));
		});
	}

	/**
	 * Opens the Tracky dashboard, or brings the existing one into view.
	 *
	 * If a dashboard tab is already open, it is revealed and no new tab is created. Otherwise a new tab is opened in
	 * the main area and the view is set to the dashboard.
	 */
    async activateView() {
        let leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
        if (!leaf) {
            leaf = this.app.workspace.getLeaf("tab"); // opens in main area like other tabs
            await leaf.setViewState({ type: VIEW_TYPE, active: true });
        }

        this.app.workspace.revealLeaf(leaf);
    }

	/**
	 * Reloads the dashboard so it shows the current task data.
	 */
	refreshViews() {
		this.app.workspace.getLeavesOfType(VIEW_TYPE).forEach((leaf) => {
			if (leaf.view instanceof TrackyView) leaf.view.render();
		});
	}


	/**
	 * Runs on startup. Creates the Tracky folders and files if they are missing, then registers the property types.
	 * Existing files are never overwritten.
	 */
	async ensureStructure() {
		for (const directories of [ROOT, BACKLOG, WORK, ARCHIVE]) {
			if (!this.app.vault.getAbstractFileByPath(directories)) {
				await this.app.vault.createFolder(directories);
			}
		}

		if (!this.app.vault.getAbstractFileByPath(TEMPLATE)) {
			await this.app.vault.create(TEMPLATE, TEMPLATE_CONTENT);
		}

		if (!this.app.vault.getAbstractFileByPath(ARCHIVE_BASE)) {
			await this.app.vault.create(ARCHIVE_BASE, ARCHIVE_BASE_CONTENT);
		}

		await this.ensurePropertyTypes();
	}

	/**
	 * Registers Tracky's property types in Obsidian's types.json.
	 */
	async ensurePropertyTypes(): Promise<void> {
		const path = `${this.app.vault.configDir}/types.json`;
		let json: { types?: Record<string, string> } = {};

		try {
			if (await this.app.vault.adapter.exists(path)) {
				json = JSON.parse(await this.app.vault.adapter.read(path));
			}
		} catch (e) {
			console.error("Tracky: Cannot parse types.json", e);
			return; // Don't overwrite a file we couldn't read
		}

		json.types = json.types || {};
		const wanted: Record<string, string> = {
			"tracky.days-planned": "number",
			"tracky.days-spent": "number",
			"tracky.task-mandatory-date": "date",
			"tracky.task-mandatory-dow": "text",
			"tracky.task-description": "text",
		};

		let changed = false;
		for (const [key, value] of Object.entries(wanted)) {
			if (json.types[key] !== value) {
				json.types[key] = value;
				changed = true;
			}
		}

		if (changed) {
			await this.app.vault.adapter.write(path, JSON.stringify(json, null, 2));
			new Notice("Tracky: Property types updated. Restart Obsidian to apply them.");
		}

	}

	/**
	 * Reads a task's properties from its file's frontmatter and metadata cache.
	 *
	 * @param file The file to read.
	 * @returns A TrackyTask, or null if the file has no frontmatter.
	 */
	readTask(file: TFile): TrackyTask | null {
        const cache = this.app.metadataCache.getFileCache(file);
        const fm = cache?.frontmatter;

        if (!fm) {
			return null;
		}

		const readProperty = (name: string) => fm[`tracky.${name}`] ?? fm.tracky?.[name];
        const tags = (getAllTags(cache) || []).map((tag) => tag.toLowerCase());
		const toText = (raw: unknown) => (raw === undefined || raw === null || raw === "" ? "" : String(raw));
		const status = toText(readProperty("task-status"));
		const mandatoryDate = toText(readProperty("task-mandatory-date"));

		return new TrackyTask(file, {
			status,
			priority: toText(readProperty("task-priority")),
			date: toText(readProperty("task-mandatory-date")).slice(0, 10),
			dow: mandatoryDate ? toDayOfWeek(mandatoryDate) : toText(readProperty("task-mandatory-dow")),
			tags,
			stage: getStage(status, tags),
			description: toText(readProperty("task-description")),
		});
    }

	/**
	 * Lists the Markdown files directly inside a folder.
	 *
	 * Subfolders are not searched, and non-Markdown files such as Archive.base are skipped. Returns an empty list if
	 * the folder does not exist.
	 *
	 * @param folderPath The vault path of the folder. Example: "Tracky/Work-dir".
	 * @returns The task files in that folder.
	 */
	listMarkdownFiles(folderPath: string): TFile[] {
        const folder = this.app.vault.getAbstractFileByPath(folderPath);
        if (!(folder instanceof TFolder)) {
			return [];
		}

		return folder.children.filter((file): file is TFile => file instanceof TFile && file.extension === "md");
    }

	/**
	 * Reads the tasks shown on the dashboard.
	 *
	 * Loads every Markdown file in Work-dir and keeps the ones that parse as valid board tasks - They have a known
	 * status and at least one of the to-do, in-progress, or done tags. Backlog and archive tags do not qualify. Tasks
	 * tagged #tracky-task-archive are also left out, even if they are still in Work-dir.
	 *
	 * @returns The valid, non-archived tasks in Work-dir.
	 */
	getBoardTasks(): TrackyTask[] {
		return this.listMarkdownFiles(WORK)
			.map((file) => this.readTask(file))
			.filter((task): task is TrackyTask => task !== null && task.stage >= 0 && !task.tags.includes(TAG_ARCHIVE));
	}

	/**
	 * Moves a file to another folder unless a file with the same name is already there.
	 *
	 * If the destination already has a file with that name, nothing is moved and a notice is shown. Nothing is overwritten.
	 *
	 * @param file The file to move.
	 * @param folder The destination folder path. Example: "Tracky/Archive".
	 * @returns True if the file was moved, false if a file with the same name already exists.
	 */
	async moveWithoutOverwrite(file: TFile, folder: string): Promise<boolean> {
		const destination = `${folder}/${file.name}`;
		if (this.app.vault.getAbstractFileByPath(destination)) {
			new Notice(`Tracky: "${file.name}" already exists in ${folder}, not moved.`);
			return false;
		}

		await this.app.fileManager.renameFile(file, destination);
		return true;
	}

	/**
	 * Moves finished tasks from Work-dir to Archive once per scheduled run.
	 *
	 * Runs on startup and then every minute. It returns early if it has already run for the latest scheduled
	 * Sunday 23:00. Otherwise, it archives each task that is Done, has the done tag, and was last modified at or
	 * before that scheduled time. Tasks finished after the scheduled time wait for the next run. It saves the
	 * scheduled time as lastArchive when it finishes.
	 */
	// async checkArchive() {
	// 	const scheduled = this.lastScheduledArchive();
	// 	const data = (await this.loadData()) || {};
	// 	if (data.lastArchive && data.lastArchive >= scheduled.getTime()) {
	// 		return;
	// 	}
	//
	// 	for (const file of this.listMarkdownFiles(WORK)) {
	// 		const task = this.readTask(file);
	//
	// 		// Skip tasks modified after the scheduled run. Any edit updates the file's modified time, so these tasks
	// 		// are archived at the next scheduled run
	// 		if (task &&
	// 			task.status === STATUS_DONE &&
	// 			task.tags.includes(TAG_DONE) &&
	// 			file.stat.mtime <= scheduled.getTime()) {
	// 			await this.archiveTask(file);
	// 		}
	// 	}
	//
	// 	data.lastArchive = scheduled.getTime();
	// 	await this.saveData(data);
	// 	this.refreshViews();
	// }

	/**
	 * Returns the most recent Sunday at 23:00 that is not after `now`.
	 *
	 * If it is Sunday before 23:00, the result is the previous Sunday, so the scheduled time is always in the past.
	 */
	lastScheduledArchive(now = new Date()) {
		const date = new Date(now);
		date.setHours(23, 0, 0, 0);
		date.setDate(date.getDate() - date.getDay()); // Back to Sunday (getDay()==0)

		if (date > now) {
			date.setDate(date.getDate() - 7);
		}
		return date;
	}

	/**
	 * Moves a task file to the Archive folder and adds the archive tag.
	 *
	 * The move is skipped if a file with the same name already exists in Archive, and in that case the tag is not
	 * added. Other tags are kept.
	 */
	async archiveTask(file: TFile): Promise<void> {
		if (!(await this.moveWithoutOverwrite(file, ARCHIVE))) {
			return;
		}

		await this.app.fileManager.processFrontMatter(file, (fm) => {
			let tags: string[] = Array.isArray(fm.tags) ? fm.tags : fm.tags ? [String(fm.tags)] : [];

			if (!tags.some((tag) => String(tag).replace(/^#/, "") === "tracky-task-archive")) {
				tags.push("tracky-task-archive");
			}
			fm.tags = tags;
		});
	}


	//This method is used only for testing the archiving when is set to 3min
	async checkArchive() {
		const now = Date.now();
		const data = (await this.loadData()) || {};
		const wait = data.lastArchive ? now - data.lastArchive : Infinity;
		console.log("[Tracky] checkArchive tick, ms since last run:", wait);
		if (wait < 3 * 60 * 1000) {
			return;
		}

		for (const file of this.listMarkdownFiles(WORK)) {
			const task = this.readTask(file);
			console.log("[Tracky] candidate:", file.name, task?.status, task?.tags);
			if (task && task.status === "Done" && task.tags.includes(TAG_DONE)) {
				console.log("[Tracky] archiving", file.name);
				await this.archiveTask(file);
			}
		}
		data.lastArchive = now;
		await this.saveData(data);
		this.refreshViews();
	}

	/**
	 * Keeps 'tracky.task-mandatory-dow' in sync with 'tracky.task-mandatory-date'.
	 */
	async syncDayOfWeek(file: TFile): Promise<void> {
		const cache = this.app.metadataCache.getFileCache(file);
		const fm = cache?.frontmatter as Record<string, any> | undefined;

		if (!fm) {
			return;
		}

		const date = String(fm["tracky.task-mandatory-date"] ?? fm.tracky?.["task-mandatory-date"] ?? "");

		if (!/^\d{4}-\d{2}-\d{2}/.test(date)) {
			return;
		}

		const dayOfWeek = toDayOfWeek(date);

		const current = String(fm["tracky.task-mandatory-dow"] ?? fm.tracky?.["task-mandatory-dow"] ?? "");
		if (current === dayOfWeek) {
			return;
		}

		await this.app.fileManager.processFrontMatter(file, (f) => {
			if (f.tracky && typeof f.tracky === "object") {
				f.tracky["task-mandatory-dow"] = dayOfWeek;
			} else {
				f["tracky.task-mandatory-dow"] = dayOfWeek;
			}
		});
	}

	/**
	 * Moves a task to a dashboard column by updating its status and tag.
	 *
	 * Runs when a card is dropped on a column. The column numbers are 0 = TO DO, 1 = IN PROGRESS, and 2 = DONE. It
	 * sets the task's status to match the column, then replaces its tracky-task-* tag with the matching one. Other
	 * tags are kept. Because the old tag is removed, a backlog task loses #tracky-task-backlog when you move it. Does
	 * nothing if the column number is not 0, 1, or 2.
	 *
	 * @param file The task file to update.
	 * @param stage The target column index (0, 1, or 2).
	 */
	async setTaskColumn(file: TFile, stage: number): Promise<void> {
		const status = [STATUS_OPEN, STATUS_IN_PROGRESS, STATUS_DONE][stage];
		const columnTag = ["tracky-task-to-do", "tracky-task-in-progress", "tracky-task-done"][stage];

		if (!status || !columnTag) {
			return;
		}

		await this.app.fileManager.processFrontMatter(file, (fm) => {
			if (fm.tracky && typeof fm.tracky === "object") {
				fm.tracky["task-status"] = status;
			} else {
				fm["tracky.task-status"] = status;
			}

			let tags: string[] = Array.isArray(fm.tags) ? fm.tags : fm.tags ? [String(fm.tags)] : [];
			tags = tags.filter((t) => !String(t).replace(/^#/, "").startsWith("tracky-task-"));
			tags.push(columnTag);
			fm.tags = tags;
		});
	}
};
