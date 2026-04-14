// Listen for the Alt+S command
chrome.commands.onCommand.addListener((command) => {
  if (command === "toggle-note") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) {
        chrome.tabs.sendMessage(tabs[0].id, { action: "toggle-note" });
      }
    });
  }
});

// Also toggle on extension icon click
chrome.action.onClicked.addListener((tab) => {
  if (tab.id) {
    chrome.tabs.sendMessage(tab.id, { action: "toggle-note" });
  }
});
