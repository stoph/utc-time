// UTC Time Converter Content Script - Pure JavaScript

/**
 * UTC Time Converter - Detects and converts UTC timestamps to local timezone
 * @class UTCTimeConverter
 */
class UTCTimeConverter {
  constructor() {
    this.processedElements = new WeakSet();
    this.processedSpans = new WeakSet();
    this.observer = null;
    this.processingTimeout = null;
    // Define UTC patterns once
    this.utcPatterns = [
      // Pattern 1: Time with colon + UTC (3:30 PM UTC, 3:30pm UTC, 15:30 UTC)
      /(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?\s+utc\b)/gi,
      // Pattern 2: Time without colon + UTC (3 PM UTC, 3pm UTC, 15 UTC) - but not if preceded by colon or digit
      /(?<![:\d])(\d{1,2}(?:\s*[ap]m)?\s*utc\b)/gi,
      // Pattern 3: Time with (UTC) or [UTC] in brackets (2pm (UTC), 3:30 PM [UTC])
      /(\d{1,2}(?::\d{2}(?::\d{2})?)?(?:\s*[ap]m)?\s*[\(\[]utc[\)\]])/gi
    ];
    this.init();
  }

  /**
   * Initializes the converter by loading settings and processing the page
   */
  async init() {
    try {
      // Load settings
      this.settings = await this.loadSettings();
      
      // Process existing content
      this.processPage();
      
      // Set up observer for dynamic content
      this.setupObserver();
      
      // Listen for settings updates
      this.setupMessageListener();
    } catch (error) {
      console.error('UTC Time Converter: Initialization error:', error);
    }
  }

  /**
   * Loads settings from Chrome storage
   */
  async loadSettings() {
    return loadSettings();
  }

  /**
   * Sets up message listener for settings updates
   */
  setupMessageListener() {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === 'reloadSettings') {
        this.reloadSettings();
      }
    });
  }

  /**
   * Reloads settings and reprocesses the page
   */
  async reloadSettings() {
    this.settings = await this.loadSettings();
    
    // Update existing tooltips with new settings
    this.updateExistingTooltips();
    
    // Clear processed elements to allow reprocessing
    this.processedElements = new WeakSet();
    this.processedSpans = new WeakSet();
    
    // Reprocess the entire page
    this.processPage();
  }

  /**
   * Updates existing tooltips with new timezone settings
   */
  updateExistingTooltips() {
    // Find all existing UTC converter tooltips
    const existingTooltips = document.querySelectorAll('[data-utc-converter="true"]');
    
    existingTooltips.forEach(tooltipElement => {
      // Get the original time string from the data attribute
      const timeString = tooltipElement.dataset.originalTime;
      
      if (timeString) {
        // Convert the time with new settings
        const converted = this.convertUTCTime(timeString);
        
        if (converted) {
          // Get timezone name for display
          const timezoneName = this.settings.timezone === 'local' 
            ? Intl.DateTimeFormat().resolvedOptions().timeZone 
            : this.settings.timezone;
          
          // Update the tooltip content
          const tooltip = tooltipElement.querySelector('.utc-converter-tooltip');
          if (tooltip) {
            tooltip.textContent = `${converted} (${timezoneName})`;
          }
        }
      }
    });
  }

  /**
   * Sets up MutationObserver for dynamic content
   */
  setupObserver() {
    this.observer = new MutationObserver((mutations) => {
      let shouldProcess = false;
      mutations.forEach((mutation) => {
        if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
          shouldProcess = true;
        }
      });
      
      if (shouldProcess) {
        // Debounce processing
        clearTimeout(this.processingTimeout);
        this.processingTimeout = setTimeout(() => {
          this.processPage();
        }, 100);
      }
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  /**
   * Processes the entire page for UTC timestamps
   */
  processPage() {
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          // Skip nodes we've already processed
          if (this.processedElements.has(node)) {
            return NodeFilter.FILTER_REJECT;
          }
          // Skip nodes inside our own wrapper spans
          if (node.parentNode && node.parentNode.dataset && node.parentNode.dataset.utcConverter) {
            return NodeFilter.FILTER_REJECT;
          }
          // Only process nodes containing UTC
          if (node.textContent.includes('UTC') || node.textContent.includes('utc')) {
            return NodeFilter.FILTER_ACCEPT;
          }
          return NodeFilter.FILTER_SKIP;
        }
      },
      false
    );

    const textNodes = [];
    let node;
    while (node = walker.nextNode()) {
      textNodes.push(node);
    }

    textNodes.forEach(textNode => {
      this.processTextNode(textNode);
    });

    // Process split time/UTC patterns on WordPress.com sites
    if (window.location.hostname.endsWith('.wordpress.com') || true) {
      this.processSplitTimePatterns();
    }
  }

  /**
   * Processes a single text node for UTC timestamps
   */
  processTextNode(textNode) {
    if (this.processedElements.has(textNode)) return;

    const originalText = textNode.textContent;
    let hasChanges = false;
    let matchCount = 0;

    // Reset lastIndex for global regex patterns
    this.utcPatterns.forEach(pattern => pattern.lastIndex = 0);

    this.utcPatterns.forEach((pattern, index) => {
      let match;
      while ((match = pattern.exec(originalText)) !== null) {
        matchCount++;
        const fullMatch = match[1];
        
        const convertedTime = this.convertUTCTime(fullMatch);
        
        if (convertedTime) {
          hasChanges = true;
        }
      }
      // Reset pattern for next use
      pattern.lastIndex = 0;
    });

    if (hasChanges) {
      this.replaceTextWithTooltips(textNode, originalText);
      this.processedElements.add(textNode);
    }
  }

  /**
   * Processes split time/UTC patterns on WordPress.com (e.g., "12PM <span>UTC</span>")
   */
  processSplitTimePatterns() {
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          // Skip nodes we've already processed
          if (this.processedElements.has(node)) {
            return NodeFilter.FILTER_REJECT;
          }
          // Skip nodes inside our own wrapper spans
          if (node.parentNode && node.parentNode.dataset && node.parentNode.dataset.utcConverter) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      },
      false
    );

    const textNodes = [];
    let node;
    while (node = walker.nextNode()) {
      textNodes.push(node);
    }

    textNodes.forEach(textNode => {
      const text = textNode.textContent;
      
      // Pattern to match time at end of text node (capture trailing space separately)
      const timeAtEndPattern = /(\d{1,2}(?::\d{2}(?::\d{2})?)?(?:\s*[ap]m)?)(\s*)$/i;
      const match = text.match(timeAtEndPattern);
      
      if (match) {
        const timeString = match[1];
        const trailingSpace = match[2];
        const nextSibling = textNode.nextSibling;
        
        // Check if next sibling is a span with p2-glossary-item class containing "UTC"
        if (nextSibling && 
            nextSibling.nodeType === Node.ELEMENT_NODE &&
            nextSibling.tagName === 'SPAN' &&
            nextSibling.classList.contains('p2-glossary-item') &&
            nextSibling.textContent.trim().toUpperCase() === 'UTC') {
          
          // Convert the time as if it had UTC
          const utcTimeString = timeString + ' UTC';
          const converted = this.convertUTCTime(utcTimeString);
          
          if (converted) {
            // Replace only the time part in the text node with our tooltip wrapper
            const beforeTime = text.substring(0, match.index);
            
            const parent = textNode.parentNode;
            if (!parent) return;
            
            const fragment = document.createDocumentFragment();
            
            // Add text before the time
            if (beforeTime) {
              fragment.appendChild(document.createTextNode(beforeTime));
            }
            
            // Add the wrapped time with tooltip (only the time part, not UTC)
            const wrapper = this.createTooltipWrapper(timeString, converted, utcTimeString);
            fragment.appendChild(wrapper);
            
            // Preserve the original spacing between time and UTC span
            if (trailingSpace) {
              fragment.appendChild(document.createTextNode(trailingSpace));
            }
            
            // Replace the text node
            parent.replaceChild(fragment, textNode);
            
            // Mark both nodes as processed
            this.processedElements.add(textNode);
            this.processedElements.add(nextSibling);
          }
        }
      }
    });
  }

  /**
   * Replaces UTC timestamps with tooltip-enabled spans (UTC part only)
   */
  replaceTextWithTooltips(textNode, originalText) {
    const parent = textNode.parentNode;
    if (!parent) return;

    let modifiedText = originalText;
    const replacements = [];

    // Reset lastIndex for global regex patterns
    this.utcPatterns.forEach(pattern => pattern.lastIndex = 0);

    this.utcPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(originalText)) !== null) {
        const fullMatch = match[1];
        const converted = this.convertUTCTime(fullMatch);
        
        if (converted) {
          // Split the match into time part and UTC part
          const timePart = fullMatch.replace(/\s*(\(utc\)|\[utc\]|utc)$/gi, '').trim();
          const utcPart = fullMatch.includes('(') ? '(UTC)' : fullMatch.includes('[') ? '[UTC]' : 'UTC';
          
          // Replace the full match with a placeholder
          const placeholder = `__UTC_PLACEHOLDER_${replacements.length}__`;
          modifiedText = modifiedText.replace(fullMatch, placeholder);
          replacements.push({
            placeholder,
            timePart,
            utcPart,
            fullMatch,
            converted
          });
        }
      }
      // Reset pattern for next use
      pattern.lastIndex = 0;
    });

    if (replacements.length === 0) return;

    // Create document fragment with replacements
    const fragment = document.createDocumentFragment();
    const parts = modifiedText.split(/(__UTC_PLACEHOLDER_\d+__)/);
    
    parts.forEach(part => {
      const replacement = replacements.find(r => r.placeholder === part);
      if (replacement) {
        // Add the entire time string as hoverable span
        const fullTimeString = replacement.timePart + ' ' + replacement.utcPart;
        const wrapper = this.createTooltipWrapper(fullTimeString, replacement.converted, replacement.fullMatch);
        fragment.appendChild(wrapper);
      } else if (part) {
        fragment.appendChild(document.createTextNode(part));
      }
    });

    // Replace text node with fragment
    parent.replaceChild(fragment, textNode);
  }

  /**
   * Creates a wrapper span with tooltip for a UTC timestamp
   */
  createTooltipWrapper(text, converted, originalTimeString) {
    const wrapper = document.createElement('span');
    wrapper.textContent = text;
    wrapper.style.position = 'relative';
    wrapper.style.cursor = 'help';
    wrapper.style.textDecoration = 'underline';
    wrapper.style.textDecorationStyle = 'dotted';
    wrapper.style.color = '#0066cc';
    wrapper.dataset.utcConverter = 'true';
    wrapper.dataset.originalTime = originalTimeString;
    
    // Track this wrapper to avoid reprocessing
    this.processedSpans.add(wrapper);
    
    // Create tooltip element
    const tooltip = document.createElement('div');
    
    // Get timezone name for display
    const timezoneName = this.settings.timezone === 'local' 
      ? Intl.DateTimeFormat().resolvedOptions().timeZone 
      : this.settings.timezone;
    
    tooltip.textContent = `${converted} (${timezoneName})`;
    tooltip.className = 'utc-converter-tooltip';
    
    const tooltipStyles = `
      position: absolute;
      bottom: 100%;
      left: 50%;
      transform: translateX(-50%);
      background: #333;
      color: white;
      padding: 8px 12px;
      border-radius: 4px;
      font-size: 12px;
      white-space: nowrap;
      z-index: 1000;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.2s;
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;
    
    tooltip.style.cssText = tooltipStyles;

    // Add arrow
    const arrow = document.createElement('div');
    arrow.style.cssText = `
      position: absolute;
      top: 100%;
      left: 50%;
      transform: translateX(-50%);
      width: 0;
      height: 0;
      border-left: 5px solid transparent;
      border-right: 5px solid transparent;
      border-top: 5px solid #333;
    `;
    tooltip.appendChild(arrow);

    wrapper.appendChild(tooltip);

    // Show/hide tooltip on hover
    wrapper.addEventListener('mouseenter', () => {
      tooltip.style.opacity = '1';
    });

    wrapper.addEventListener('mouseleave', () => {
      tooltip.style.opacity = '0';
    });

    return wrapper;
  }

  /**
   * Converts UTC time using date-fns (time-only focus)
   */
  convertUTCTime(utcText) {
    try {
      // Clean up the time string (remove UTC or (UTC) or [UTC])
      let cleanTime = utcText.replace(/\s*(\(utc\)|\[utc\]|utc)$/gi, '').trim();
      
      // Parse time format
      const timeMatch = cleanTime.match(/(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?(?:\s*([ap]m))?/i);
      
      if (!timeMatch) {
        return null;
      }

      let hour24 = parseInt(timeMatch[1]);
      const minutes = parseInt(timeMatch[2]) || 0;
      const seconds = parseInt(timeMatch[3]) || 0;
      const ampm = timeMatch[4];
      
      // Convert to 24-hour format
      if (ampm) {
        if (ampm.toLowerCase() === 'pm' && hour24 < 12) hour24 += 12;
        if (ampm.toLowerCase() === 'am' && hour24 === 12) hour24 = 0;
      }
      
      // Create UTC date for today with the specified time
      const today = new Date();
      const utcDate = new Date(Date.UTC(
        today.getUTCFullYear(), 
        today.getUTCMonth(), 
        today.getUTCDate(), 
        hour24, 
        minutes, 
        seconds
      ));
      
      if (isNaN(utcDate.getTime())) {
        return null;
      }

      // Format the converted time
      const formatted = this.formatDateTime(utcDate);
      return formatted;
    } catch (error) {
      console.error('UTC Time Converter: Error converting UTC time:', error);
      return null;
    }
  }

  /**
   * Formats a date using the user's settings (time only)
   */
  formatDateTime(date) {
    const options = createTimeFormatOptions(this.settings, false);
    return date.toLocaleString('en-US', options);
  }
}

// Initialize the converter when the page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new UTCTimeConverter();
  });
} else {
  new UTCTimeConverter();
}