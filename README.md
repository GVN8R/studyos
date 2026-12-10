# StudyOS — V4.0 (development)

This branch builds on the V3.8 workload-versus-available-time feature with faster daily availability entry. V3.7.1 release notes are retained below for reference.

## V3.7.1 release notes

### What's new in V3.7.1
- Made Quick Estimate Editor actions more explicit and visually easier to identify on assignment cards and in Start Here.
- Added brief guidance explaining that remaining time can be edited directly without opening the full assignment editor.
- Added an accessible save confirmation after a quick estimate is saved.
- Preserved the existing Start Here scoring logic while investigating student feedback about recommendation quality.
- Updated the regular assignment editor to preserve custom remaining-time estimates (1–1,440 minutes), not only preset values.

## Existing functionality retained
- Optional estimated-time-remaining field on assignment creation and editing.
- Start Here ranks unfinished assignments using deadline urgency, priority, and estimated remaining effort.
- Start Here explains the recommendation with the deadline, priority (when High or Low), and time estimate.
- Changing an assignment's time estimate marks the Daily Check-in plan as changed.
- Existing assignments without estimates remain valid and are treated neutrally until edited.

## Data compatibility
V3.7.1 preserves the existing localStorage keys:
- `studyos-assignments`
- `studyos-sessions`
- `studyos-checkin-date`
- `studyos-last-course`
- `studyos-last-priority`

The new `remainingMinutes` property is added to assignments. Existing assignment records are not discarded or migrated destructively.

## Install
1. Make a backup of your current project files.
2. Replace `index.html`, `style.css`, and `script.js` with the files in this folder.
3. Commit and push the changes to your GitHub Pages repository.
4. Open the deployed site and test with a few sample assignments.

## Suggested manual checks
1. Confirm the Quick Edit action is easy to identify on an assignment card and in Start Here.
2. Change an estimate using Quick Edit and confirm a visible “Estimate saved” confirmation appears.
3. Confirm the updated estimate remains visible after refreshing the page.
4. Confirm the full assignment editor still works independently of Quick Edit.
5. Confirm a completed assignment is never selected for Start Here.
6. Add an assignment with a due date tomorrow and a 60-minute estimate.
7. Add a High-priority assignment due four days from now with a 15-minute estimate. Compare its recommendation with an assignment due tomorrow.
8. Give two assignments the same due date and priority, but different estimates. The shorter estimate should receive a modest preference.
9. Edit an assignment's estimate and confirm Daily Check-in changes to `Plan changed` if today's plan was already reviewed.
10. Confirm older assignments with no estimate still display and sort normally.
11. Confirm assignments and study sessions remain after refreshing the page.

## Important
The estimate represents the work still remaining, not the original total assignment length. Update it as progress is made. Difficulty and progress are not tracked as separate fields in this version; students can reflect both in the remaining-time estimate.

The recommendation weights are an initial, transparent experiment—not a guarantee that every recommendation will match every student's judgment. Validate with testers before making further changes.


## V3.8 — Workload vs. available time (in development)
- Students can enter available study hours for each of the next seven days.
- Availability is stored separately under `studyos-availability`; existing assignment, session, and check-in data is unchanged.
- The comparison includes unfinished overdue assignments and assignments due within the seven-day window.
- Assignments without remaining-time estimates are identified so the workload total is not presented as complete.
- A potential shortfall or remaining capacity is shown only after all seven availability values and all relevant assignment estimates are present.
- Availability values accept 0–24 hours in half-hour increments and are saved automatically.

## V3.8 manual checks before release
1. Confirm all seven dates appear in order, starting with today.
2. Enter 2 hours for each day and refresh; confirm the values persist.
3. Change one day to 0 hours and confirm zero is counted as an entered value.
4. Clear one day; confirm the comparison returns to an incomplete state.
5. Add an unfinished assignment due within seven days with a 60-minute estimate; confirm workload increases by one hour.
6. Add an overdue unfinished assignment with an estimate; confirm it is included.
7. Add an assignment due after the seven-day window; confirm it is excluded.
8. Mark an in-window assignment complete; confirm its workload is excluded.
9. Leave an in-window assignment without an estimate; confirm the interface warns that the workload total is incomplete and does not show a shortfall/capacity result.
10. Complete all seven availability entries and all relevant assignment estimates; confirm the shortfall or remaining-capacity calculation.
11. Confirm existing assignments, study sessions, check-in status, and custom estimates still work after refresh.


## V3.9 — Faster availability entry (in development)
- Students can save a typical daily availability value from 0 to 24 hours in half-hour increments.
- Students can apply that value to selected days in the rolling seven-day window.
- Each day's availability remains individually editable.
- Existing availability remains stored under `studyos-availability`; the typical value is stored separately under `studyos-availability-typical-hours`.
- Existing assignments, study sessions, check-ins, and availability values are not reset or migrated.
- The weekly availability total and V3.8 workload comparison continue to use the seven individual daily values.

## V3.9 manual checks before release
1. Confirm the existing seven daily availability values remain visible after updating to V3.9.
2. Enter a typical value and apply it to all seven selected days; confirm each day updates and the weekly total recalculates.
3. Unselect two days, apply a typical value, and confirm only the selected five days change.
4. Change one day's value manually and confirm the other days remain unchanged.
5. Confirm zero is accepted as a valid typical value.
6. Confirm blank, negative, greater-than-24, and non-half-hour values are rejected.
7. Refresh and confirm both daily values and the saved typical value persist.
8. Confirm the workload comparison still handles incomplete availability, missing assignment estimates, overdue assignments, completed assignments, and assignments outside the seven-day window.
9. Confirm existing assignments, custom estimates, study sessions, and Daily Check-in still work.


## V4.0 — Availability-aware study recommendations (in development)

- Adds a rule-based Study Recommendations section without changing the existing Start Here ranking.
- Uses unfinished assignments due within the next seven days, their deadlines, priority, and remaining-time estimates.
- Identifies larger assignments that may benefit from an earlier start.
- Compares the seven daily availability values with estimated workload when all required values are present.
- Compares planned session duration with entered availability for each day.
- Suggests reviewing session distribution when sessions occupy at least three consecutive days and another day has entered capacity.
- Recommends preserving spare capacity when estimated workload fits available time.
- Does not create, move, or delete sessions; students decide whether to follow suggestions.
- Does not assume blank availability means free time, or that scheduled sessions have been completed.
- Existing localStorage keys and stored assignment/session records remain unchanged.

## V4.0 manual checks before release

1. Confirm the recommendation section appears and updates after adding, editing, completing, or deleting an assignment.
2. Confirm completed assignments are excluded.
3. Confirm a large assignment due within seven days can receive an earlier-start suggestion.
4. Confirm missing estimates produce a warning and suppress a complete workload-versus-availability conclusion.
5. Confirm incomplete availability is identified and blank days are never treated as available.
6. Confirm a complete workload comparison reports a shortfall when estimated workload exceeds availability.
7. Confirm a manageable workload receives a no-change / preserve-capacity recommendation.
8. Confirm sessions exceeding entered daily availability are flagged.
9. Confirm consecutive study-session days plus an available unscheduled day can produce an optional distribution suggestion.
10. Confirm no recommendation creates, moves, or deletes a session.
11. Confirm changing availability or sessions refreshes recommendations.
12. Confirm existing assignments, custom estimates, sessions, availability, and Daily Check-in data survive refresh.
13. Confirm existing Start Here ordering and scoring remain unchanged.
14. Confirm the interface remains usable on a narrow mobile screen.
