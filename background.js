chrome.runtime.onInstalled.addListener(() => {
  console.log('Tab Collections Manager installed');
});

chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.create({ url: chrome.runtime.getURL('manager.html') });
});

// Global keyboard shortcuts
chrome.commands.onCommand.addListener(async (command) => {
  switch (command) {
    case 'quick-save':
      await handleQuickSave();
      break;
    case 'open-manager':
      chrome.tabs.create({ url: chrome.runtime.getURL('manager.html') });
      break;
    case 'restore-last':
      await handleRestoreLast();
      break;
  }
});

async function handleQuickSave() {
  try {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    if (tabs.length === 0) return;

    const collection = {
      id: Date.now().toString(),
      name: `Quick Save ${new Date().toLocaleTimeString()}`,
      tabs: tabs.map(tab => ({
        id: Date.now() + Math.random(),
        title: tab.title,
        url: tab.url,
        completed: false
      })),
      notes: 'Auto-saved via keyboard shortcut',
      color: 'blue',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const { collections = [] } = await chrome.storage.local.get(['collections']);
    collections.unshift(collection);
    await chrome.storage.local.set({ collections });

    // Show notification
    chrome.notifications.create({
      type: 'basic',
      iconUrl: '/icon.png',
      title: 'Tabs Saved!',
      message: `Saved ${tabs.length} tabs as "${collection.name}"`
    });
  } catch (error) {
    console.error('Error in quick save:', error);
  }
}

async function handleRestoreLast() {
  try {
    const { collections = [] } = await chrome.storage.local.get(['collections']);
    if (collections.length === 0) return;

    const lastCollection = collections[0];

    for (const tab of lastCollection.tabs) {
      if (tab.url && !tab.url.startsWith('chrome://')) {
        await chrome.tabs.create({ url: tab.url, active: false });
      }
    }

    // Show notification
    chrome.notifications.create({
      type: 'basic',
      iconUrl: '/icon.png',
      title: 'Collection Restored!',
      message: `Restored "${lastCollection.name}" with ${lastCollection.tabs.length} tabs`
    });
  } catch (error) {
    console.error('Error in restore last:', error);
  }
}