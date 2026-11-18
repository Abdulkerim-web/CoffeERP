import { useState, useEffect } from 'react';

// Ethiopian Calendar Utilities
// Based on the Ethiopic (Ge'ez) calendar system

const ETHIOPIAN_MONTHS = [
  'መስከረም', // Meskerem (Sept 11 - Oct 10)
  'ጥቅምት',  // Tikimt (Oct 11 - Nov 9)
  'ኅዳር',   // Hidar (Nov 10 - Dec 9)
  'ታኅሣሥ',  // Tahsas (Dec 10 - Jan 8)
  'ጥር',    // Tir (Jan 9 - Feb 7)
  'የካቲት', // Yekatit (Feb 8 - Mar 9)
  'መጋቢት',  // Megabit (Mar 10 - Apr 8)
  'ሚያዝያ',  // Miazia (Apr 9 - May 8)
  'ግንቦት',  // Ginbot (May 9 - June 7)
  'ሰኔ',    // Sene (June 8 - July 7)
  'ሐምሌ',   // Hamle (July 8 - Aug 6)
  'ነሐሴ',   // Nehase (Aug 7 - Sept 5)
  'ጳጉሜን',  // Pagumen (Sept 6 - Sept 10/11)
];

interface EthiopianDate {
  year: number;
  month: number; // 1-13
  day: number;
}

interface GregorianDate {
  year: number;
  month: number; // 0-11
  day: number;
}

// Convert Gregorian to Ethiopian date
function gregorianToEthiopian(gYear: number, gMonth: number, gDay: number): EthiopianDate {
  // Ethiopian year starts on Sept 11 (or Sept 12 in Gregorian leap years)
  const JDN = gregorianToJDN(gYear, gMonth + 1, gDay);
  return jdnToEthiopian(JDN);
}

// Convert Ethiopian to Gregorian date
function ethiopianToGregorian(eYear: number, eMonth: number, eDay: number): GregorianDate {
  const JDN = ethiopianToJDN(eYear, eMonth, eDay);
  return jdnToGregorian(JDN);
}

// Gregorian to Julian Day Number
function gregorianToJDN(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  
  return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

// Julian Day Number to Gregorian
function jdnToGregorian(jdn: number): GregorianDate {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  
  return { year, month: month - 1, day }; // month is 0-based for JS Date
}

// Ethiopian to Julian Day Number
function ethiopianToJDN(year: number, month: number, day: number): number {
  const era = Math.floor((year - 1) / 4);
  return (
    era * 1461 +
    (year - 1) % 4 * 365 +
    (month - 1) * 30 +
    day +
    1723856 +
    (month < 13 ? 0 : month - 13) * 5
  );
}

// Julian Day Number to Ethiopian
function jdnToEthiopian(jdn: number): EthiopianDate {
  const r = (jdn - 1723856) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year = 4 * Math.floor((jdn - 1723856) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  
  return { year, month, day };
}

// Is Ethiopian leap year
function isEthiopianLeapYear(year: number): boolean {
  return year % 4 === 3;
}

// Days in Ethiopian month
function daysInEthiopianMonth(year: number, month: number): number {
  if (month === 13) {
    return isEthiopianLeapYear(year) ? 6 : 5;
  }
  return 30;
}

interface EthiopianDatePickerProps {
  value: string; // ISO date string or empty
  onChange: (isoDate: string) => void;
  label?: string;
  required?: boolean;
  error?: string;
  minDate?: Date; // Minimum allowed date (Gregorian)
}

export default function EthiopianDatePicker({
  value,
  onChange,
  label,
  required,
  error,
  minDate,
}: EthiopianDatePickerProps) {
  const [ethiopianDate, setEthiopianDate] = useState<EthiopianDate>({ year: 2017, month: 1, day: 1 });
  const [isOpen, setIsOpen] = useState(false);

  // Initialize from value or today
  useEffect(() => {
    if (value) {
      const date = new Date(value);
      const eth = gregorianToEthiopian(date.getFullYear(), date.getMonth(), date.getDate());
      setEthiopianDate(eth);
    } else {
      const today = new Date();
      const eth = gregorianToEthiopian(today.getFullYear(), today.getMonth(), today.getDate());
      setEthiopianDate(eth);
    }
  }, [value]);

  function handleDateChange(newEthDate: EthiopianDate) {
    setEthiopianDate(newEthDate);
    const greg = ethiopianToGregorian(newEthDate.year, newEthDate.month, newEthDate.day);
    const gregorianDate = new Date(greg.year, greg.month, greg.day);
    
    // Validate against minDate if provided
    if (minDate && gregorianDate < minDate) {
      return; // Don't update if invalid
    }
    
    onChange(gregorianDate.toISOString());
  }

  function handleYearChange(delta: number) {
    handleDateChange({ ...ethiopianDate, year: ethiopianDate.year + delta });
  }

  function handleMonthChange(delta: number) {
    let newMonth = ethiopianDate.month + delta;
    let newYear = ethiopianDate.year;
    
    if (newMonth > 13) {
      newMonth = 1;
      newYear++;
    } else if (newMonth < 1) {
      newMonth = 13;
      newYear--;
    }
    
    // Adjust day if it exceeds the new month's days
    const maxDay = daysInEthiopianMonth(newYear, newMonth);
    const newDay = Math.min(ethiopianDate.day, maxDay);
    
    handleDateChange({ year: newYear, month: newMonth, day: newDay });
  }

  function handleDaySelect(day: number) {
    handleDateChange({ ...ethiopianDate, day });
    setIsOpen(false);
  }

  // Get Gregorian date for display
  const gregorianDate = ethiopianToGregorian(ethiopianDate.year, ethiopianDate.month, ethiopianDate.day);
  const gregorianDateObj = new Date(gregorianDate.year, gregorianDate.month, gregorianDate.day);
  const displayGregorian = gregorianDateObj.toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });

  // Generate days for current month
  const daysInMonth = daysInEthiopianMonth(ethiopianDate.year, ethiopianDate.month);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  // Check if a day is disabled (before minDate)
  function isDayDisabled(day: number): boolean {
    if (!minDate) return false;
    const testDate = ethiopianToGregorian(ethiopianDate.year, ethiopianDate.month, day);
    const testDateObj = new Date(testDate.year, testDate.month, testDate.day);
    return testDateObj < minDate;
  }

  return (
    <div style={{ position: 'relative' }}>
      {label && (
        <label style={{ 
          display: 'block', 
          fontSize: '0.85rem', 
          fontWeight: 600, 
          color: 'rgba(255, 255, 255, 0.7)', 
          marginBottom: '0.5rem', 
          textTransform: 'uppercase', 
          letterSpacing: '0.05em' 
        }}>
          {label} {required && '*'}
        </label>
      )}

      {/* Display Box */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{
          padding: '0.875rem 1rem',
          background: 'rgba(255, 255, 255, 0.05)',
          border: error ? '1px solid rgba(239, 68, 68, 0.5)' : '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: 10,
          color: '#fff',
          fontSize: '0.95rem',
          cursor: 'pointer',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div>
          <div style={{ fontWeight: 600 }}>
            {ETHIOPIAN_MONTHS[ethiopianDate.month - 1]} {ethiopianDate.day}, {ethiopianDate.year}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.5)', marginTop: 2 }}>
            {displayGregorian}
          </div>
        </div>
        <div style={{ fontSize: '1.2rem' }}>📅</div>
      </div>

      {error && (
        <div style={{ marginTop: '0.5rem', color: '#f87171', fontSize: '0.85rem' }}>
          ⚠️ {error}
        </div>
      )}

      {/* Calendar Popup */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: 8,
            background: 'linear-gradient(135deg, rgba(30, 30, 40, 0.98), rgba(20, 20, 30, 0.98))',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            borderRadius: 12,
            padding: '1rem',
            zIndex: 1000,
            boxShadow: '0 10px 25px rgba(0, 0, 0, 0.5)',
          }}
        >
          {/* Month/Year Navigation */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <button
              onClick={() => handleMonthChange(-1)}
              style={{
                background: 'rgba(255, 255, 255, 0.1)',
                border: 'none',
                borderRadius: 6,
                padding: '0.5rem',
                color: '#fff',
                cursor: 'pointer',
                fontSize: '1.2rem',
              }}
            >
              ←
            </button>
            
            <div style={{ textAlign: 'center', flex: 1 }}>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff' }}>
                {ETHIOPIAN_MONTHS[ethiopianDate.month - 1]}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 }}>
                <button
                  onClick={() => handleYearChange(-1)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'rgba(255, 255, 255, 0.6)',
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                  }}
                >
                  ◄
                </button>
                <span style={{ fontSize: '1rem', color: 'rgba(255, 255, 255, 0.8)' }}>
                  {ethiopianDate.year}
                </span>
                <button
                  onClick={() => handleYearChange(1)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'rgba(255, 255, 255, 0.6)',
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                  }}
                >
                  ►
                </button>
              </div>
            </div>
            
            <button
              onClick={() => handleMonthChange(1)}
              style={{
                background: 'rgba(255, 255, 255, 0.1)',
                border: 'none',
                borderRadius: 6,
                padding: '0.5rem',
                color: '#fff',
                cursor: 'pointer',
                fontSize: '1.2rem',
              }}
            >
              →
            </button>
          </div>

          {/* Days Grid */}
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(7, 1fr)', 
            gap: 4 
          }}>
            {days.map((day) => {
              const isSelected = day === ethiopianDate.day;
              const isDisabled = isDayDisabled(day);
              
              return (
                <button
                  key={day}
                  onClick={() => !isDisabled && handleDaySelect(day)}
                  disabled={isDisabled}
                  style={{
                    padding: '0.5rem',
                    background: isSelected
                      ? 'linear-gradient(135deg, #6366f1, #8b5cf6)'
                      : isDisabled
                      ? 'rgba(255, 255, 255, 0.02)'
                      : 'rgba(255, 255, 255, 0.05)',
                    border: 'none',
                    borderRadius: 6,
                    color: isDisabled ? 'rgba(255, 255, 255, 0.3)' : '#fff',
                    fontSize: '0.9rem',
                    cursor: isDisabled ? 'not-allowed' : 'pointer',
                    fontWeight: isSelected ? 700 : 400,
                    opacity: isDisabled ? 0.5 : 1,
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Close button */}
          <button
            onClick={() => setIsOpen(false)}
            style={{
              width: '100%',
              marginTop: '1rem',
              padding: '0.625rem',
              background: 'rgba(255, 255, 255, 0.1)',
              border: 'none',
              borderRadius: 8,
              color: 'rgba(255, 255, 255, 0.8)',
              fontSize: '0.85rem',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}
