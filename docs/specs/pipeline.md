# Spec: pipeline

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

The layout is `docs/mockups/final-pipeline.html`.

- **PIPE-1** Five columns. The first four are the open stages in order: New, Qualified, Proposal, Negotiation. The fifth holds two boxes, Won above Lost. Each column is at least 232 px wide, the columns share any spare width, and the board scrolls sideways when the window is too narrow for all five.
- **PIPE-2** A card can be dragged to any place in any open column, or into the Won or the Lost box, which are separate places to drop. It stays where it was dropped, after a refresh and a restart. Each open column has a drop place under its last card, so a card dropped below the others goes last. A card created anywhere else goes to the top of its stage.
- **PIPE-3** Dropping a card in another column changes the deal's stage, with everything in DEAL-2 to DEAL-4 and DEAL-7.
- **PIPE-4** An open deal's card shows its name, organization, value and close date, and its probability as a thin bar in the stage's color with the percentage beside it. A late deal's card has the "Late" tag and its date in Raspberry. A Won or Lost deal is a compact row: name, value and "Closed" with the date; it can be dragged like a card. Clicking a card or row (not dragging) opens the deal.
- **PIPE-5** Beside the page title: an "Add deal" button. Above the board, a summary panel with the total value, expected revenue and count of all open deals, and under them a single bar split into the four open stages, each part in its stage's color and as wide as its share of the open value, with a legend giving each stage's name and value. Each open column has a heading panel with the stage's name, its count, its total value and its expected revenue. The Won and Lost boxes show their count and total value for the last 30 days. All figures change as soon as a card is dropped, without waiting for the server.
- **PIPE-6** Won and Lost show the deals closed in the last 30 days: today and the 29 days before it. Below each list a line reads "23 older deals" and links to the Deals table filtered to that stage.
- **PIPE-7** Each open column, and each of the Won and Lost boxes, has an "Add deal" button that opens the deal form with the stage set to that one.
- **PIPE-8** Cards can be moved with the keyboard: Space picks one up, the arrow keys move it, Space drops it, Escape puts it back.
- **PIPE-9** After a move to another column, a message such as "Northwind renewal moved to Won" appears for eight seconds with an Undo button. Undo puts the card, its stage, probability and dates back as they were and removes the stage-change entry. Only a deal's latest move can be undone: the backend refuses any other with "This move can no longer be undone.", and the app says "The move couldn't be undone."
- **PIPE-10** If saving a move fails, the card goes back and a message says the move wasn't saved.
