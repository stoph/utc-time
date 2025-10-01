// Shared utilities for UTC Time Converter

/**
 * Default settings for the extension
 */
const DEFAULT_SETTINGS = {
  timezone: 'local',
  timeFormat: 'h:mm A'
};

/**
 * Creates time formatting options for Intl.DateTimeFormat
 * @param {Object} settings - User settings
 * @param {boolean} includeDate - Whether to include date in format
 * @returns {Object} Options object for toLocaleString
 */
function createTimeFormatOptions(settings, includeDate = true) {
  const options = {
    timeZone: settings.timezone === 'local' ? undefined : settings.timezone,
    hour: 'numeric',
    minute: '2-digit',
    second: settings.timeFormat.includes('ss') ? '2-digit' : undefined,
    hour12: settings.timeFormat.includes('A')
  };

  if (includeDate) {
    options.year = 'numeric';
    options.month = 'short';
    options.day = 'numeric';
  }

  return options;
}

/**
 * Formats a time preview for display
 * @param {Object} settings - User settings
 * @param {Date} sampleTime - Sample time to format (defaults to 3 PM UTC)
 * @returns {string} Formatted time string
 */
function formatTimePreview(settings, sampleTime = new Date('2024-09-30T15:00:00Z')) {
  let convertedTime;
  if (settings.timezone === 'local') {
    convertedTime = sampleTime;
  } else {
    // Convert to specific timezone
    const options = { timeZone: settings.timezone };
    convertedTime = new Date(sampleTime.toLocaleString('en-US', options));
  }

  const options = createTimeFormatOptions(settings, false);
  return convertedTime.toLocaleString('en-US', options);
}

/**
 * Loads settings from Chrome storage
 * @returns {Promise<Object>} Settings object
 */
function loadSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, resolve);
  });
}

