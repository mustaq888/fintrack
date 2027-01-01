# FinTrack

A personal finance portfolio project with three React routes for reviewing monthly cash flow, browsing a paginated ledger and recording income or expenses. Spring Boot validates amounts and writes exact decimal values to PostgreSQL. Flyway applies the versioned schema.

## Live demo

[Explore the password-free FinTrack demo](https://fintrack-mustaq888.vercel.app/?demo=1) to browse a fictional ledger and monthly cash-flow report.

The [private operator workspace](https://fintrack-mustaq888.vercel.app/) connects to Neon PostgreSQL through the Render API. The deployment owner can retrieve `FINTRACK_OPERATOR_PASSWORD` in Render. A synthetic expense was written and verified after reload.

## Run locally

Start a fresh PostgreSQL database named `fintrack`. Set `FINTRACK_DB_PASSWORD` in your shell and configure `FINTRACK_DB_USER` and `FINTRACK_JDBC_URL` if using a different account or connection. Start the API with `mvn spring-boot:run` (Java 21). In `frontend`, run `npm ci` then `npm run dev`. Vite proxies API requests to port 8080.

The hosted workspace is a single-operator demo. Use synthetic entries only. To enable operator authentication on a hosted instance, set `FINTRACK_OPERATOR_PASSWORD` and `FINTRACK_BIND_ADDRESS`. The default local backend binds to loopback.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | /api/health | Check database connectivity |
| POST | /api/entries | Save a ledger entry |
| GET | /api/entries?month=2030-02&page=0 | List up to 25 entries in reverse date order |
| GET | /api/reports?month=2030-02 | Income, expenses, net cash flow and category totals |

An entry has `bookedOn` (ISO date), `kind` (INCOME or EXPENSE), `category`, `memo` and a positive INR `amount` with up to two decimal places. The report computes net cash flow as income minus expenses, scoped to one month.

## Verification and interview notes

Run `python3 scripts/smoke.py` with the backend connected to an empty disposable database. The script writes synthetic rows and checks amount validation, date boundaries and report totals. The Actions workflow provisions a PostgreSQL service for the same check.

The database stores money as `numeric(12,2)` and Java uses `BigDecimal` for totals. Monthly queries use an inclusive start and exclusive next-month boundary so PostgreSQL can filter by indexed dates. Ledger ordering includes the stable ID as a tie-breaker.
