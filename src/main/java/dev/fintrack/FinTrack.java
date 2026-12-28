package dev.fintrack;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

@SpringBootApplication
public class FinTrack {
    public static void main(String[] args) {
        SpringApplication.run(FinTrack.class, args);
    }
}

@RestController
@RequestMapping("/api")
class LedgerController {
    private final JdbcClient jdbc;

    LedgerController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    enum Kind { INCOME, EXPENSE }

    record EntryInput(
        @NotNull LocalDate bookedOn,
        @NotNull Kind kind,
        @NotBlank @Size(max = 40) String category,
        @NotBlank @Size(max = 160) String memo,
        @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal amount
    ) {}

    @GetMapping("/health")
    Map<String, String> health() {
        jdbc.sql("SELECT 1").query(Integer.class).single();
        return Map.of("status", "ok");
    }

    @PostMapping("/entries")
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, Long> record(@RequestBody @Valid EntryInput entry) {
        long id = jdbc.sql("""
            INSERT INTO entries (booked_on, kind, category, memo, amount)
            VALUES (:day, :kind, :category, :memo, :amount) RETURNING id
            """).param("day", entry.bookedOn()).param("kind", entry.kind().name())
            .param("category", entry.category().strip()).param("memo", entry.memo().strip())
            .param("amount", entry.amount()).query(Long.class).single();
        return Map.of("id", id);
    }

    @GetMapping("/entries")
    List<Map<String, Object>> entries(@RequestParam YearMonth month,
                                     @RequestParam(defaultValue = "0") @Min(0) @Max(10000) int page) {
        return jdbc.sql("""
            SELECT id, booked_on, kind, category, memo, amount FROM entries
            WHERE booked_on >= :start AND booked_on < :end
            ORDER BY booked_on DESC, id DESC LIMIT 25 OFFSET :offset
            """).param("start", month.atDay(1)).param("end", month.plusMonths(1).atDay(1))
            .param("offset", page * 25).query().listOfRows();
    }

    @GetMapping("/reports")
    Map<String, Object> report(@RequestParam YearMonth month) {
        var rows = jdbc.sql("""
            SELECT kind, category, SUM(amount) AS total FROM entries
            WHERE booked_on >= :start AND booked_on < :end GROUP BY kind, category
            ORDER BY kind, total DESC, category
            """).param("start", month.atDay(1)).param("end", month.plusMonths(1).atDay(1))
            .query().listOfRows();
        BigDecimal income = totalFor(rows, Kind.INCOME);
        BigDecimal expense = totalFor(rows, Kind.EXPENSE);
        return Map.of("income", income, "expense", expense, "balance", income.subtract(expense), "categories", rows);
    }

    private BigDecimal totalFor(List<Map<String, Object>> rows, Kind kind) {
        return rows.stream().filter(row -> kind.name().equals(row.get("kind")))
            .map(row -> (BigDecimal) row.get("total")).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
