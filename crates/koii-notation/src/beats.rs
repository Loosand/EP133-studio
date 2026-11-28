use std::fmt;
use std::ops::{Add, AddAssign, Mul, Sub, SubAssign};

// These units cover every grid, swing in 1/50 increments, and dotted and triplet durations.
const UNITS_PER_BEAT: i64 = 4800;

/// Exact position or duration in quarter-note beats.
#[derive(Clone, Copy, Debug, Default, Eq, Ord, PartialEq, PartialOrd)]
pub struct Beat(i64);

impl Beat {
    pub const ZERO: Self = Self(0);

    pub(crate) const fn fraction(numerator: i64, denominator: i64) -> Self {
        assert!((UNITS_PER_BEAT * numerator) % denominator == 0);
        Self(UNITS_PER_BEAT * numerator / denominator)
    }

    pub(crate) fn scale(self, numerator: i64, denominator: i64) -> Self {
        assert!((self.0 * numerator) % denominator == 0);
        Self(self.0 * numerator / denominator)
    }

    pub(crate) fn whole_multiple(self, unit: Self) -> Option<usize> {
        (unit.0 != 0 && self.0 % unit.0 == 0).then(|| (self.0 / unit.0) as usize)
    }

    pub(crate) fn tick(self, ticks_per_beat: u16) -> u64 {
        let ticks = self.0 * i64::from(ticks_per_beat);
        let floor = ticks / UNITS_PER_BEAT;
        let rest = ticks % UNITS_PER_BEAT;
        // Python round(Fraction) rounds a half tick to the nearest even integer.
        (floor
            + i64::from(
                rest * 2 > UNITS_PER_BEAT || (rest * 2 == UNITS_PER_BEAT && floor % 2 != 0),
            )) as u64
    }

    pub fn as_f64(self) -> f64 {
        self.0 as f64 / UNITS_PER_BEAT as f64
    }
}

impl Add for Beat {
    type Output = Self;

    fn add(self, other: Self) -> Self {
        Self(self.0 + other.0)
    }
}

impl AddAssign for Beat {
    fn add_assign(&mut self, other: Self) {
        *self = *self + other;
    }
}

impl Sub for Beat {
    type Output = Self;

    fn sub(self, other: Self) -> Self {
        Self(self.0 - other.0)
    }
}

impl SubAssign for Beat {
    fn sub_assign(&mut self, other: Self) {
        *self = *self - other;
    }
}

impl Mul<usize> for Beat {
    type Output = Self;

    fn mul(self, count: usize) -> Self {
        Self(self.0 * count as i64)
    }
}

impl fmt::Display for Beat {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let (mut divisor, mut rest) = (UNITS_PER_BEAT, self.0 % UNITS_PER_BEAT);
        while rest != 0 {
            (divisor, rest) = (rest, divisor % rest);
        }
        let divisor = divisor.abs();
        let numerator = self.0 / divisor;
        let denominator = UNITS_PER_BEAT / divisor;
        if denominator == 1 {
            write!(f, "{numerator}")
        } else {
            write!(f, "{numerator}/{denominator}")
        }
    }
}
