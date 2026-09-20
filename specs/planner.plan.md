# Planner task submission

Observed: Task garden is a same-origin iframe with a New task field and Add task
button. The existing Planner API explores the demo and returns predefined
acceptance criteria containing the submitted task.

Required: Selecting Planner and submitting that form starts the existing planner,
using the entered text. Show progress and open Plan when ready. Keep standalone
demo behavior and other modes working.

Seed: navigate to `/` on the isolated local backend supplied by
`playground/playwright.config.ts`; wait for Local backend online.

Coverage: `playground/tests/planner.spec.ts`.

1. Select Planner, enter `Prepare the release checklist`, click Add task. Expect
   one plan job with that text, visible progress, and the completed Plan tab.
2. Reset the preview, select Broken action, submit a new task with Enter. Expect
   planning to succeed even though the simulated app action is broken.
3. Reject a submission with a service error. Expect the error, preserved text,
   and enabled retry. Whitespace must not create a job.
4. With authentication required, planning is disabled; switching to Runner still
   allows local demo interactions.

Existing playground tests cover the standalone workflow and mobile demo behavior.
