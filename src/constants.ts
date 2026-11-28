export const VIEW_TYPE = "tracky-dashboard";

// Directories
export const ROOT = "Tracky";
export const BACKLOG = `${ROOT}/Backlog`;
export const WORK = `${ROOT}/Work-dir`;
export const ARCHIVE = `${ROOT}/Archive`;

export const TEMPLATE = `${ROOT}/TRACKY_TASK_TEMPLATE.md`;

// Statuses
export const STATUS_OPEN = "Open";
export const STATUS_IN_PROGRESS = "In_Progress";
export const STATUS_DONE = "Done";
export const STATUSES = [STATUS_OPEN, STATUS_IN_PROGRESS, STATUS_DONE];
export const STATUS_STAGE: Record<string, number> = { Open: 0, In_Progress: 1, Done: 2 };

// Tags
export const TAG_TODO = "#tracky-task-to-do";
export const TAG_PROGRESS = "#tracky-task-in-progress";
export const TAG_DONE = "#tracky-task-done";
export const TAG_ARCHIVE = "#tracky-task-archive";
export const TAG_BACKLOG = "#tracky-task-backlog"
export const TAG_STAGE: Record<string, number> = {
	[TAG_TODO]: 0,
	[TAG_PROGRESS]: 1,
	[TAG_DONE]: 2,
};

// 	Allowed values:
//  Priority: Low | Medium | High
//  Status:   Open | In_Progress | Done
//  DOW:      Mon | Tue | Wed | Thu | Fri | Sat | Sun
export const TEMPLATE_CONTENT = `---
tracky.task-priority: Low
tracky.task-status: Open
tracky.days-planned:
tracky.days-spent:
tracky.task-description:
tracky.task-mandatory-date:
tracky.task-mandatory-dow:
tags:
  - tracky-task-backlog
---
#### Task

---
#### Links
`;

export const ARCHIVE_BASE = `${ARCHIVE}/Archive.base`;
export const ARCHIVE_BASE_CONTENT = `filters:
  and:
    - file.inFolder("${ARCHIVE}")
    - file.ext == "md"
properties:
  file.name:
    displayName: Task name
  note.tracky.days-planned:
    displayName: Days planned
  note.tracky.days-spent:
    displayName: Days spent
  note.tracky.task-description:
    displayName: Description
views:
  - type: table
    name: Archived tasks
    order:
      - file.name
      - note.tracky.days-planned
      - note.tracky.days-spent
      - note.tracky.task-description
`;

export const COLUMNS = [
	{ key: "Open", title: "TO DO" },
	{ key: "In_Progress", title: "IN PROGRESS" },
	{ key: "Done", title: "DONE" },
];

export const DOW_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
