# Spec: dashboard

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

The layout is `docs/mockups/final-dashboard.html`: the four figures in a row, then the line chart beside the bar chart, then a bottom row split 50 / 25 / 25: the funnel takes half, follow-ups a quarter and recent activity a quarter. In the two quarter-width lists each row is compact: the date sits under the text, and an activity's type tag above its text.

- **DASH-1** Four figures across the top: revenue won this month, deals won this month, open pipeline value, expected revenue. The two "this month" figures show the change from last month: revenue as a percentage ("Down 42% from November"), deals won as a count ("Down 3 from November"), equal months as "Same as November", and revenue after a month with none as "Up from nothing in November". The open pipeline figure links to the Pipeline.
- **DASH-2** A line chart of revenue won in each of the last six months, including this one. A deal counts in the month of its closed-on date.
- **DASH-3** A bar chart of deals won and deals lost in each of the same six months.
- **DASH-4** A funnel of value by stage, New to Won, drawn as a real funnel: five bands stacked from New at the top to Won at the bottom, centered, each in its stage's color and as wide as its value, with slanted sides that narrow to the next band. Each band's value is the total value of the deals that have reached that stage or a later one. A Lost deal counts up to the stage it was in when it was lost; one added straight into Lost counts in New only. Won counts every won deal. The stage's name and value sit beside its band, not on it, and a line below says what share of the value that enters the pipeline is won.
- **DASH-5** Recent activity: the latest six activities and stage changes, each linking to its contact or deal.
- **DASH-6** Follow-ups: overdue first (oldest first), then coming up (soonest first), each with its date, description, the contact or deal it belongs to as a link, and a "Done" checkbox. Ticking it removes the row. The panel scrolls once the list is taller than 560 px, and its heading shows the counts.
- **DASH-7** Every figure is worked out from the database when the page loads, and again after any change made on the page.
- **DASH-8** Charts have a tooltip with the exact figure, labelled axes, and a line of text for screen readers that says what the chart shows.
