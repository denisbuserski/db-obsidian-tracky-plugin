# Tracky

![tracky-dashboard](tracky-dashboard.png)

## Description
Tracky is a simple dashboard plugin for [Obsidian](https://obsidian.md/), used to track your tasks on a weekly basis via 3 categories - TODO, IN PROGRESS and DONE. 
Tasks are created via a template, which has the following properties:
- Task priority - There are 3 priorities and each one has a colour - Low(Blue), Medium(Orange) and High(Red). The initial prio is Low.
- Task status - There are 3 statuses which should be used and each one has a colour - Open(Purple), In_Progress(Yellow), Done(Green). The initial status is Open.
- Days planned - A number field where you add how many days you plan to work on this task. This property is not visible on the dashboard.
- Days spent - A number field where you add how many days you worked on this task. It's used just to compare how much you have planned and how much you spent. This property is not visible on the dashboard.
- Task description - Small description you can add to the task, which is visible from the dashboard, so you know what the task is about.
- Task mandatory date - Used when you want to do a task on a specific day. If there are 3 or fewer days until the day of the task this field will be marked in red(Example - ).
- Task mandatory date of the week - Based on the mandatory date it calculates what day of the week it is.
- Tags - You can add any tags here. The ones, which the dashboard heavily relies on are "#tracky-task-to-do", "#tracky-task-in-progress", "#tracky-task-done" and "#tracky-task-archive"

In each task you 2 headers - "Task" and "Links", where you write in free text what you want to do.
When a task is created from the template it will have an open status and tag "#tracky-task-to-do". The priority of the statuses and tags is the following:
- Statues: Open -> In_Progress -> Done
- Tags: "#tracky-task-to-do" -> "#tracky-task-in-progress" -> "#tracky-task-done"

If the status does not match the correct tag or vice versa:
- Status Open = "#tracky-task-to-do"
- Status In_Progress = "#tracky-task-in-progress"
- Status Done = "#tracky-task-done"

On the dashboard the task will be displayed in the category with the lower priority status/tag. Example:
- Task has Status Done and tag "#tracky-task-to-do" -> Will be in the TO DO column
- Task has Status In_Progress and tag "#tracky-task-done" -> Will be in th IN PROGRESS column



Every Sunday at 23:00 it checks the DONE category and moves the task to the directory '/Archive' and add "#tracky-task-archive" tag to the task, so it does not appear on the dashboard.

It is build according to my needs, so it might be missing feature other people use.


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
