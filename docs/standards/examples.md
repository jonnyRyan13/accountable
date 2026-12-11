# Examples

Good and bad examples for the rules in [`../STANDARDS.md`](../STANDARDS.md) that are most often misapplied. The examples are short illustrations, not code from this repo.

## Compute what can be computed

Bad: the count is stored, and must be kept in step with the list by hand.

```tsx
const [deals, setDeals] = useState<Deal[]>([]);
const [openDealCount, setOpenDealCount] = useState(0);

useEffect(() => {
  setOpenDealCount(deals.filter((deal) => deal.status === "open").length);
}, [deals]);
```

Good: the count is computed from the list, so it cannot be wrong.

```tsx
const openDealCount = deals.filter((deal) => deal.status === "open").length;
```

## Keep server data in the cache

Bad: the query result is copied into local state. When the cache refreshes, the copy does not.

```tsx
const { data } = useQuery({ queryKey: dealKeys.list(), queryFn: fetchDeals });
const [deals, setDeals] = useState<Deal[]>([]);

useEffect(() => {
  if (data) setDeals(data);
}, [data]);
```

Good: the component reads the query directly, and a change goes through a mutation that invalidates it.

```tsx
const { data: deals = [], isPending, error } = useQuery({
  queryKey: dealKeys.list(),
  queryFn: fetchDeals,
});

const closeDeal = useMutation({
  mutationFn: (dealId: number) => api.closeDeal(dealId),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: dealKeys.all }),
});
```

## Keep view state in the URL

Bad: the filter is lost on reload and cannot be shared.

```tsx
const [stage, setStage] = useState("all");
```

Good: the filter is in the URL.

```tsx
const [searchParams, setSearchParams] = useSearchParams();
const stage = searchParams.get("stage") ?? "all";
```

## Test behaviour, not internals

Bad: the test checks that a function was called. It passes even if the deal is never saved.

```python
def test_create_deal(mocker):
    insert_deal = mocker.patch("backend.app.deals.insert_deal")
    client.post("/deals", json={"name": "Renewal", "organization_id": 1})
    insert_deal.assert_called_once()
```

Good: the test checks what a caller can see, against the real test database.

```python
def test_created_deal_appears_in_the_list(client):
    response = client.post("/deals", json={"name": "Renewal", "organization_id": 1})
    assert response.status_code == 201

    names = [deal["name"] for deal in client.get("/deals").json()]
    assert "Renewal" in names
```

The same applies in the frontend. Bad:

```tsx
expect(setStage).toHaveBeenCalledWith("won");
```

Good:

```tsx
await user.selectOptions(screen.getByLabelText("Stage"), "Won");
expect(screen.getByRole("row", { name: /Renewal/ })).toBeVisible();
expect(screen.queryByRole("row", { name: /Lost deal/ })).not.toBeInTheDocument();
```

## One word per concept

Bad: one thing has three names, and a reader has to work out that they are the same.

```
database column:   company_id
API field:         orgId
frontend variable: account
```

Good: the spec calls it an organization, so everything does.

```
database column:   organization_id
API field:         organization_id
frontend variable: organization
```

## Names by kind

| Kind | Bad | Good |
|---|---|---|
| Function | `dealData()` | `fetchDeals()` |
| Boolean | `overdue`, `flag` | `isOverdue`, `has_owner` |
| Collection | `contactList`, `contact` | `contacts` |
| Abbreviation | `orgCnt`, `actTs` | `organizationCount`, `activityTimestamp` |

## No early abstraction

Bad: two tables need a date formatted, so a general-purpose formatter with options is built for uses that do not exist.

```ts
function formatValue(value: unknown, options: { kind: "date" | "money" | "percent"; locale?: string; fallback?: string }) { ... }
```

Good: each place formats its own date. If a third place needs the same thing, extract a function then, shaped by three real uses.

```ts
const closedOn = new Date(deal.closed_at).toLocaleDateString();
```

## No defensive clutter

Bad: the error is swallowed, and the caller gets an empty list that looks like "no deals".

```python
def list_deals(connection: Connection) -> list[Deal]:
    try:
        return _query_deals(connection)
    except Exception:
        return []
```

Good: the function does its job. A database failure surfaces as an error, where it can be seen and fixed.

```python
def list_deals(connection: Connection) -> list[Deal]:
    return _query_deals(connection)
```
