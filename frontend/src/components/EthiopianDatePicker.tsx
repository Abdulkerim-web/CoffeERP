import React, { useState, useEffect } from 'react';
import './EthiopianDatePicker.css';

interface EthiopianDate {
  year: number;
  month: number;
  day: number;
}

interface EthiopianDatePickerProps {
  value?: string; // ISO date string
  onChange: (isoDate: string) => void;
  minDate?: Date; // Minimum selectable date (in Gregorian)
  maxDate?: Date; // Maximum selectable date (in Gregorian)
  label?: string;
  required?: boolean;
  error?: string;
}

// Ethiopian month names in Ge'ez
const ETHIOPIAN_MONTHS = [
  'መስከረም', // Meskerem (1)
  'ጥቅምት',  // Tikimt (2)
  'ሐዳር',   // Hidar (3)
  'ታህሳስ',  // Tahsas (4)
  'ጥር',    // Tir (5)
  'የካቲት',  // Yekatit (6)
  'መጋቢት',  // Megabit (7)
  'ሚያዝያ',  // Miazia (8)
  'ግንቦት',  // Ginbot (9)
  'ሰኔ',    // Sene (10)
  'ሐምሌ',   // Hamle (11)
  'ነሐሴ',   // Nehase (12)
  'ጳጉሜን',  // Pagumen (13)
];

/**
 * Check if an Ethiopian year is a leap year
 * Ethiopian leap year: year % 4 === 3
 */
function isEthiopianLeapYear(year: number): boolean {
  return year % 4 === 3;
}

/**
 * Get the number of days in an Ethiopian month
 */
function getDaysInEthiopianMonth(month: number, year: number): number {
  if (month <= 12) {
    return 30; // First 12 months have 30 days each
  }
  // 13th month (Pagumen) has 5 or 6 days
  return isEthiopianLeapYear(year) ? 6 : 5;
}

/**
 * Convert Gregorian date to Julian Day Number
 */
function gregorianToJDN(date: Date): number {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;

  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

/**
 * Convert Julian Day Number to Gregorian date
 */
function jdnToGregorian(jdn: number): Date {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);

  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);

  return new Date(year, month - 1, day);
}

/**
 * Convert Ethiopian date to Julian Day Number
 */
function ethiopianToJDN(eth: EthiopianDate): number {
  const { year, month, day } = eth;
  const jdn =
    Math.floor(365.25 * (year + 8)) +
    30 * (month - 1) +
    day +
    1723856;
  return jdn;
}

/**
 * Convert Julian Day Number to Ethiopian date
 */
function jdnToEthiopian(jdn: number): EthiopianDate {
  const r = (jdn - 1723856) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);

  const year = Math.floor((jdn - 1723856) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460) - 1;
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;

  return { year, month, day };
}

/**
 * Convert Gregorian Date to Ethiopian Date
 */
function gregorianToEthiopian(date: Date): EthiopianDate {
  const jdn = gregorianToJDN(date);
  return jdnToEthiopian(jdn);
}

/**
 * Convert Ethiopian Date to Gregorian Date
 */
function ethiopianToGregorian(eth: EthiopianDate): Date {
  const jdn = ethiopianToJDN(eth);
  return jdnToGregorian(jdn);
}

/**
 * Get current date in Ethiopian calendar
 */
function getCurrentEthiopianDate(): EthiopianDate {
  return gregorianToEthiopian(new Date());
}

const EthiopianDatePicker: React.FC<EthiopianDatePickerProps> = ({
  value,
  onChange,
  minDate,
  maxDate,
  label = 'Expected Delivery Date',
  required = false,
  error,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedEthiopianDate, setSelectedEthiopianDate] = useState<EthiopianDate | null>(null);
  const [displayMonth, setDisplayMonth] = useState<number>(1);
  const [displayYear, setDisplayYear] = useState<number>(2019);

  // Initialize with current Ethiopian date or provided value
  useEffect(() => {
    if (value) {
      const gregorianDate = new Date(value);
      const ethDate = gregorianToEthiopian(gregorianDate);
      setSelectedEthiopianDate(ethDate);
      setDisplayMonth(ethDate.month);
      setDisplayYear(ethDate.year);
    } else {
      const currentEth = getCurrentEthiopianDate();
      setDisplayMonth(currentEth.month);
      setDisplayYear(currentEth.year);
    }
  }, [value]);

  // Get min and max dates in Ethiopian calendar
  const minEthiopianDate = minDate ? gregorianToEthiopian(minDate) : null;
  const maxEthiopianDate = maxDate ? gregorianToEthiopian(maxDate) : null;

  const handleDateClick = (day: number) => {
    const ethDate: EthiopianDate = {
      year: displayYear,
      month: displayMonth,
      day,
    };

    // Convert to Gregorian to check if within bounds
    const gregorianDate = ethiopianToGregorian(ethDate);
    
    // Normalize dates to midnight for comparison (date-only, ignore time)
    const gregorianMidnight = new Date(gregorianDate.getFullYear(), gregorianDate.getMonth(), gregorianDate.getDate());

    // Check if date is within allowed range
    if (minDate) {
      const minMidnight = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate());
      if (gregorianMidnight < minMidnight) {
        return; // Don't select dates before minDate
      }
    }
    if (maxDate) {
      const maxMidnight = new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate());
      if (gregorianMidnight > maxMidnight) {
        return; // Don't select dates after maxDate
      }
    }

    setSelectedEthiopianDate(ethDate);
    
    // Convert to ISO string and call onChange
    // Use midnight UTC to avoid timezone issues
    const isoDate = new Date(Date.UTC(gregorianDate.getFullYear(), gregorianDate.getMonth(), gregorianDate.getDate()));
    const isoString = isoDate.toISOString();
    onChange(isoString);
    setIsOpen(false);
  };

  const handlePrevMonth = () => {
    if (displayMonth === 1) {
      setDisplayMonth(13);
      setDisplayYear(displayYear - 1);
    } else {
      setDisplayMonth(displayMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (displayMonth === 13) {
      setDisplayMonth(1);
      setDisplayYear(displayYear + 1);
    } else {
      setDisplayMonth(displayMonth + 1);
    }
  };

  const isDateDisabled = (day: number): boolean => {
    const ethDate: EthiopianDate = {
      year: displayYear,
      month: displayMonth,
      day,
    };

    const gregorianDate = ethiopianToGregorian(ethDate);
    
    // Normalize dates to midnight for comparison (date-only, ignore time)
    const gregorianMidnight = new Date(gregorianDate.getFullYear(), gregorianDate.getMonth(), gregorianDate.getDate());

    // Disable if before minDate
    if (minDate) {
      const minMidnight = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate());
      if (gregorianMidnight < minMidnight) {
        return true;
      }
    }

    // Disable if after maxDate
    if (maxDate) {
      const maxMidnight = new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate());
      if (gregorianMidnight > maxMidnight) {
        return true;
      }
    }

    return false;
  };

  const isToday = (day: number): boolean => {
    const currentEth = getCurrentEthiopianDate();
    return (
      displayYear === currentEth.year &&
      displayMonth === currentEth.month &&
      day === currentEth.day
    );
  };

  const isSelected = (day: number): boolean => {
    if (!selectedEthiopianDate) return false;
    return (
      selectedEthiopianDate.year === displayYear &&
      selectedEthiopianDate.month === displayMonth &&
      selectedEthiopianDate.day === day
    );
  };

  const daysInMonth = getDaysInEthiopianMonth(displayMonth, displayYear);

  const formatDisplayValue = (): string => {
    if (!selectedEthiopianDate) return '';
    
    const { year, month, day } = selectedEthiopianDate;
    const monthName = ETHIOPIAN_MONTHS[month - 1];
    
    // Also show Gregorian date for clarity
    const gregorianDate = ethiopianToGregorian(selectedEthiopianDate);
    const gregorianFormatted = gregorianDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    
    return `${monthName} ${day}, ${year} (${gregorianFormatted})`;
  };

  return (
    <div className="ethiopian-date-picker">
      <label className="date-picker-label">
        {label} {required && <span className="required-asterisk">*</span>}
      </label>
      
      <div className="date-input-wrapper">
        <input
          type="text"
          value={formatDisplayValue()}
          onClick={() => setIsOpen(!isOpen)}
          readOnly
          placeholder="Select delivery date (Ethiopian Calendar)"
          className={`date-input ${error ? 'error' : ''}`}
          required={required}
        />
        <button
          type="button"
          className="calendar-icon-button"
          onClick={() => setIsOpen(!isOpen)}
        >
          📅
        </button>
      </div>

      {error && <div className="date-picker-error">{error}</div>}

      {isOpen && (
        <div className="calendar-dropdown">
          <div className="calendar-header">
            <button
              type="button"
              className="nav-button"
              onClick={handlePrevMonth}
            >
              ◀
            </button>
            <div className="month-year-display">
              <span className="month-name">{ETHIOPIAN_MONTHS[displayMonth - 1]}</span>
              <span className="year-number">{displayYear}</span>
            </div>
            <button
              type="button"
              className="nav-button"
              onClick={handleNextMonth}
            >
              ▶
            </button>
          </div>

          <div className="calendar-grid">
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const disabled = isDateDisabled(day);
              const today = isToday(day);
              const selected = isSelected(day);

              return (
                <button
                  key={day}
                  type="button"
                  className={`day-button ${disabled ? 'disabled' : ''} ${
                    today ? 'today' : ''
                  } ${selected ? 'selected' : ''}`}
                  onClick={() => handleDateClick(day)}
                  disabled={disabled}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="calendar-footer">
            <button
              type="button"
              className="close-button"
              onClick={() => setIsOpen(false)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default EthiopianDatePicker;
