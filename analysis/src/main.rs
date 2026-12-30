//! Integer-only verification of the cash flows supplied by the web engine.
//! Each input line contains opening cash followed by pairs of monthly
//! guaranteed net cash flow and positive contingent income.
use std::io::{self, BufRead};

fn project(opening: i64, flows: &[(i64, i64)], pct: i64) -> (i64, i64, usize, i64) {
    let (mut cash, mut low, mut month) = (opening, opening, 0);
    for (index, &(base, extra)) in flows.iter().enumerate() {
        cash += base + (extra * pct + 50) / 100;
        if cash < low {
            low = cash;
            month = index + 1;
        }
    }
    (cash, low, month, (-low).max(0))
}

fn parse(line: &str) -> Result<(i64, Vec<(i64, i64)>), &'static str> {
    let values = line
        .split_whitespace()
        .map(|s| s.parse::<i64>())
        .collect::<Result<Vec<_>, _>>()
        .map_err(|_| "invalid integer")?;
    if !(3..=121).contains(&values.len()) || values.len() % 2 == 0 {
        return Err("expected opening cash and 1 to 60 monthly pairs");
    }
    // Bounds leave ample space for 60 months of whole-taka arithmetic.
    if values.iter().any(|v| v.unsigned_abs() > 100_000_000_000) {
        return Err("cash flow out of range");
    }
    let mut flows = Vec::new();
    for pair in values[1..].chunks_exact(2) {
        if pair[1] < 0 {
            return Err("negative contingent income");
        }
        flows.push((pair[0], pair[1]));
    }
    Ok((values[0], flows))
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    for (path, line) in io::stdin().lock().lines().enumerate() {
        let (opening, flows) = parse(&line?)?;
        for pct in 0..=100 {
            let (cash, low, month, buffer) = project(opening, &flows, pct);
            println!("{path},{pct},{cash},{low},{month},{buffer}");
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rounds_each_month() {
        assert_eq!(project(0, &[(0, 1), (0, 1)], 50), (2, 0, 0, 0));
    }
    #[test]
    fn keeps_earliest_minimum() {
        assert_eq!(
            project(10, &[(-20, 5), (0, 0), (100, 0)], 0),
            (90, -10, 1, 10)
        );
    }
    #[test]
    fn opening_deficit() {
        assert_eq!(project(-30, &[(60, 0)], 100), (30, -30, 0, 30));
    }
    #[test]
    fn invalid_rows() {
        for s in [
            "",
            "3",
            "2 1",
            "0 1 -2",
            "0 1 x",
            "-9223372036854775808 0 1",
        ] {
            assert!(parse(s).is_err());
        }
    }
}
