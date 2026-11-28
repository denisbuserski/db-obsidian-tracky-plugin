import { TFile } from "obsidian";

export class TrackyTask {
	// Same order as TEMPLATE_CONTENT
	priority: string;
	status: string;
	description: string;
	date: string;
	dow: string;

	// Derived from the file, not the template
	file: TFile;
	tags: string[];
	stage: number;

	constructor(file: TFile, fields: Omit<TrackyTask, "file">) {
		this.file = file;
		this.priority = fields.priority;
		this.status = fields.status;
		this.description = fields.description;
		this.date = fields.date;
		this.dow = fields.dow;
		this.tags = fields.tags;
		this.stage = fields.stage;
	}
}
