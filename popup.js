// Popup JavaScript
document.addEventListener('DOMContentLoaded', function() {
  const timezoneSelect = document.getElementById('timezone');
  const timeFormatSelect = document.getElementById('timeFormat');
  
  // Debug: Check if elements exist
  if (!timezoneSelect) console.error('timezone select not found');
  if (!timeFormatSelect) console.error('timeFormat select not found');

  // Load saved settings
  chrome.storage.sync.get(DEFAULT_SETTINGS, function(settings) {
    timezoneSelect.value = settings.timezone;
    timeFormatSelect.value = settings.timeFormat;
  });

  // Auto-save when settings change
  [timezoneSelect, timeFormatSelect].forEach(element => {
    if (element) {
      element.addEventListener('change', function() {
        const settings = {
          timezone: timezoneSelect.value,
          timeFormat: timeFormatSelect.value
        };
        
        // Auto-save settings
        chrome.storage.sync.set(settings, function() {
          // Notify content script to reload settings
          chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
            if (tabs[0]) {
              chrome.tabs.sendMessage(tabs[0].id, {action: 'reloadSettings'});
            }
          });
          
          // Show success message
          showStatus('Settings saved!', 'success');
        });
        
      });
    }
  });



  function showStatus(message, type) {
    const status = document.querySelector('.status');
    status.textContent = message;
    status.className = `status ${type}`;
    
    setTimeout(() => {
      status.textContent = '✓ Extension is active and scanning for UTC timestamps';
      status.className = 'status';
    }, 2000);
  }

});
