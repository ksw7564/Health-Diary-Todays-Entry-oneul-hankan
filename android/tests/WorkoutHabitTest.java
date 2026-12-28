package com.ksw7564.oneulhankan.test;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

public final class WorkoutHabitTest {
    private static LocalDate date(String s) { return LocalDate.parse(s); }
    private static void equal(Object got, Object expected) {
        if (!java.util.Objects.equals(got, expected)) throw new AssertionError(got + " != " + expected);
    }
    public static void main(String[] args) {
        LocalDate sunday = date("2026-12-27");
        List<LocalDate> dates = Arrays.asList(date("2026-12-01"), date("2026-12-21"), date("2026-12-23"),
            date("2026-12-25"), date("2026-12-27"), date("2026-12-27"), date("2026-12-30"));
        WorkoutHabit h = new WorkoutHabit(dates, sunday, 3);
        equal(h.weekDays, 4); equal(h.monthDays, 5); equal(h.count(), "4/3 회"); equal(h.caption(), "목표 초과 달성");
        h = new WorkoutHabit(dates, date("2026-12-25"), 3);
        equal(h.count(), "3/3 회"); equal(h.caption(), "목표 달성");
        h = new WorkoutHabit(dates, date("2026-12-23"), 3);
        equal(h.count(), "2/3 회"); equal(h.caption(), "목표까지 1회");
        h = new WorkoutHabit(dates, date("2026-12-28"), 3);
        equal(h.count(), "0/3 회"); equal(h.caption(), "목표까지 3회"); // new Monday
        h = new WorkoutHabit(dates, sunday, 0);
        equal(h.count(), "5 일"); equal(h.caption(), "오늘 운동 완료");
        h = new WorkoutHabit(dates, date("2026-12-29"), 0);
        equal(h.caption(), "최근 운동 2일 전");
        h = new WorkoutHabit(dates, date("2026-12-28"), 0);
        equal(h.caption(), "최근 운동 어제");
        h = new WorkoutHabit(dates, date("2027-01-01"), 3);
        equal(h.monthDays, 0); equal(h.weekDays, 1); // cross month/year within a week
        h = new WorkoutHabit(Collections.emptyList(), sunday, 0);
        equal(h.count(), "0 일"); equal(h.caption(), "첫 한칸을 채워요");
        h = new WorkoutHabit(dates, sunday, 99);
        equal(h.goal, 0);
        System.out.println("PASS widget: unique completed dates, future exclusion, 2/3, 3/3, 4/3, Monday/month/year boundaries, unset goal and no records");
    }
}
