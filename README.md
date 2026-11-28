# Tracky

## Screenshots
![tracky-dashboard-view](tracky-dashboard-view.png)

![tracky-archive](tracky-archive.png)

## Description
Tracky is a simple dashboard plugin for [Obsidian](https://obsidian.md/) that helps you track your tasks on a weekly basis in 3 columns: TO DO, IN PROGRESS and DONE.

Tasks are created from a template with these properties:
- **Task priority**: Low (blue), Medium (orange) or High (red). The initial priority is Low.
- **Task status**: Open (purple), In_Progress (yellow) or Done (green). The initial status is Open.
- **Days planned**: How many days you plan to work on the task. Not shown on the dashboard.
- **Days spent**: How many days you actually worked on the task, to compare with the plan. Not shown on the dashboard.
- **Task description**: A short description shown on the dashboard card, so you know what the task is about.
- **Task mandatory date**: The day the task must be done. Shown in red when it is overdue or due within 3 days. Used when you want to do a task on a specific day.
- **Task mandatory day of the week**: Based on the mandatory date it calculates what day of the week it is.
- **Tags**: You can add any tags here. The ones, which the dashboard heavily relies on are `#tracky-task-to-do`, `#tracky-task-in-progress`, `#tracky-task-done` and `#tracky-task-archive`.

Each task has two headers, "Task" and "Links", where you write what you want to do in free text.


## Status and tags
A new task starts with status Open and tag `#tracky-task-to-do`. The matching pairs are:
- Status Open = `#tracky-task-to-do`
- Status In_Progress = `#tracky-task-in-progress`
- Status Done = `#tracky-task-done`

If the status and tag disagree, the task is shown in the column with the lower stage:
- Status Done with tag `#tracky-task-to-do` → TO DO column
- Status In_Progress with tag `#tracky-task-done` → IN PROGRESS column

You can drag a card to another column to change its status and tag. Clicking a card opens its task note in a new tab.


## Archiving
Every Sunday at 23:00, Tracky moves DONE tasks to `Tracky/Archive` and adds the `#tracky-task-archive` tag, so they no longer appear on 
the dashboard. Tasks edited after the scheduled time are archived at the next run. If a file with the same name already exists in Archive, 
the task is not moved.


## Installation
On first start, Tracky creates the `Tracky` folders, the task template and `Archive.base`. Restart Obsidian once so the property types take effect.


## Note
Tracky is built for my own needs, so it may be missing features other people use.


## How to run
```bash
npm install
```

```bash
npm run build
```

```bash
npm run dev
```
