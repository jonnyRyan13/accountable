"""The six stages in order, which are open, and each one's usual probability (DEAL-1)."""

OPEN_STAGES = ["New", "Qualified", "Proposal", "Negotiation"]
CLOSED_STAGES = ["Won", "Lost"]
STAGES = OPEN_STAGES + CLOSED_STAGES

USUAL_PROBABILITY = {
    "New": 10,
    "Qualified": 25,
    "Proposal": 50,
    "Negotiation": 75,
    "Won": 100,
    "Lost": 0,
}

# The stages the funnel shows, top to bottom.
FUNNEL_STAGES = OPEN_STAGES + ["Won"]


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES
