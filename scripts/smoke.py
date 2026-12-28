import json
from urllib.request import Request, urlopen
from urllib.error import HTTPError

BASE = "http://localhost:8080/api/"


def call(path, data=None, expected=200):
    request = Request(BASE + path, data=json.dumps(data).encode() if data else None,
                      headers={"Content-Type": "application/json"})
    try:
        with urlopen(request, timeout=5) as response:
            assert response.status == expected
            return json.load(response)
    except HTTPError as error:
        if expected < 400 or error.code != expected:
            raise


assert call("health") == {"status": "ok"}
entry = dict(bookedOn="2030-02-28", kind="INCOME", category="Salary",
             memo="Synthetic payslip", amount="500.50")
assert call("entries", entry, 201)["id"] > 0
call("entries", dict(entry, kind="EXPENSE", category="Transit", amount="31.20"), 201)
call("entries", dict(entry, amount="0"), 400)
call("entries", dict(entry, amount="1.001"), 400)
assert len(call("entries?month=2030-02")) == 2
assert call("entries?month=2030-03") == []
report = call("reports?month=2030-02")
assert (report["income"], report["expense"], report["balance"]) == (500.5, 31.2, 469.3)
print("Health, write/read, validation, month boundaries and net cash flow passed.")
