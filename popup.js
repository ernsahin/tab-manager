class TabManager {
  constructor() {
    this.init();
  }

  async init() {
    await this.loadCurrentTab();
    await this.loadQuickBookmarks();
    await this.loadRecentCollections();
    this.setupEventListeners();
    this.setupFaviconErrorHandling();
    this.setupKeyboardNavigation();
  }

  setupEventListeners() {
    document.getElementById('saveCurrentTabs').addEventListener('click', () => {
      this.saveCurrentTabs();
    });

    document.getElementById('openManager').addEventListener('click', () => {
      chrome.tabs.create({ url: chrome.runtime.getURL('manager.html') });
      window.close();
    });

    // Add side panel toggle button
    const headerDiv = document.querySelector('.header .flex-between > div');
    if (headerDiv) {
      const sidePanelBtn = document.createElement('button');
      sidePanelBtn.innerHTML = '📌';
      sidePanelBtn.className = 'theme-toggle';
      sidePanelBtn.title = 'Open in Side Panel';
      sidePanelBtn.style.marginLeft = '8px';
      sidePanelBtn.addEventListener('click', async () => {
        try {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          await chrome.sidePanel.open({ tabId: tab.id });
          window.close();
        } catch (error) {
          console.log('Side panel not supported, opening in new tab instead');
          chrome.tabs.create({ url: chrome.runtime.getURL('popup.html') });
          window.close();
        }
      });
      document.querySelector('.theme-toggle').parentNode.appendChild(sidePanelBtn);
    }

    document.getElementById('showAllCollections').addEventListener('click', () => {
      chrome.tabs.create({ url: chrome.runtime.getURL('manager.html') });
      window.close();
    });

    document.getElementById('addCurrentTabToBookmark').addEventListener('click', () => {
      this.addCurrentTabToBookmark();
    });


    document.getElementById('themeToggle').addEventListener('click', () => {
      this.toggleTheme();
    });

    this.loadTheme();
    this.setupCollectionListeners();
  }

  setupCollectionListeners() {
    // Handle compact collection clicks and template actions
    document.addEventListener('click', (e) => {
      // Handle template action buttons
      if (e.target.classList.contains('create-from-template')) {
        e.stopPropagation();
        const collectionId = e.target.dataset.collectionId;
        if (collectionId) {
          this.createFromTemplate(collectionId);
        }
        return;
      }

      if (e.target.classList.contains('restore-template')) {
        e.stopPropagation();
        const collectionId = e.target.dataset.collectionId;
        if (collectionId) {
          this.restoreCollection(collectionId);
        }
        return;
      }

      // Handle regular collection clicks (restore)
      if (e.target.closest('.collection-item-compact')) {
        const collectionElement = e.target.closest('.collection-item-compact');
        const collectionId = collectionElement?.dataset.collectionId;
        if (collectionId) {
          this.restoreCollection(collectionId);
        }
      }
    });

    // Handle quick search with debouncing
    const searchInput = document.getElementById('quickSearch');
    if (searchInput) {
      let searchTimeout;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
          this.handleQuickSearch(e.target.value);
        }, 300);
      });

      // Show filters when user starts typing
      searchInput.addEventListener('focus', () => {
        this.showSearchFilters();
      });

      // Keyboard shortcuts
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          searchInput.value = '';
          searchInput.blur();
          this.handleQuickSearch('');
        }
      });
    }

    // Handle search filters
    ['domainFilter', 'statusFilter', 'typeFilter'].forEach(filterId => {
      document.getElementById(filterId)?.addEventListener('change', () => {
        this.applySearchFilters();
      });
    });

    // Handle manage templates button
    document.getElementById('manageTemplates')?.addEventListener('click', () => {
      chrome.tabs.create({ url: chrome.runtime.getURL('manager.html#templates') });
      window.close();
    });
  }

  async handleQuickSearch(query) {
    if (!query.trim()) {
      // Reset to normal view and hide filters
      document.getElementById('searchFilters').style.display = 'none';
      await this.loadRecentCollections();
      return;
    }

    // Show filters when searching
    this.showSearchFilters();
    this.applySearchFilters();
  }

  showSearchFilters() {
    const filtersElement = document.getElementById('searchFilters');
    if (filtersElement) {
      filtersElement.style.display = 'flex';
      this.populateDomainFilter();
    }
  }

  async populateDomainFilter() {
    try {
      const { collections = [] } = await chrome.storage.local.get(['collections']);
      const domains = new Set();

      collections.forEach(collection => {
        collection.tabs.forEach(tab => {
          try {
            const url = new URL(tab.url);
            domains.add(url.hostname);
          } catch (e) {
            // Invalid URL, skip
          }
        });
      });

      const domainFilter = document.getElementById('domainFilter');
      if (domainFilter) {
        // Keep the "All domains" option and add found domains
        const currentValue = domainFilter.value;
        domainFilter.innerHTML = '<option value="">All domains</option>' +
          Array.from(domains).sort().map(domain =>
            `<option value="${domain}">${domain}</option>`
          ).join('');
        domainFilter.value = currentValue;
      }
    } catch (error) {
      console.error('Error populating domain filter:', error);
    }
  }

  async applySearchFilters() {
    try {
      const query = document.getElementById('quickSearch').value.trim();
      const domainFilter = document.getElementById('domainFilter').value;
      const statusFilter = document.getElementById('statusFilter').value;
      const typeFilter = document.getElementById('typeFilter').value;

      const { collections = [] } = await chrome.storage.local.get(['collections']);

      // Apply all filters
      const filteredResults = collections.filter(collection => {
        // Text search filter
        let matchesText = !query;
        if (query) {
          matchesText = collection.name.toLowerCase().includes(query.toLowerCase()) ||
            collection.tabs.some(tab =>
              tab.title.toLowerCase().includes(query.toLowerCase()) ||
              tab.url.toLowerCase().includes(query.toLowerCase())
            );
        }

        // Domain filter
        let matchesDomain = !domainFilter;
        if (domainFilter) {
          matchesDomain = collection.tabs.some(tab => {
            try {
              const url = new URL(tab.url);
              return url.hostname === domainFilter;
            } catch (e) {
              return false;
            }
          });
        }

        // Status filter
        let matchesStatus = !statusFilter;
        if (statusFilter === 'completed') {
          matchesStatus = collection.tabs.every(tab => tab.completed);
        } else if (statusFilter === 'pending') {
          matchesStatus = collection.tabs.some(tab => !tab.completed);
        }

        // Type filter
        let matchesType = !typeFilter;
        if (typeFilter === 'pinned') {
          matchesType = collection.isPinned;
        } else if (typeFilter === 'template') {
          matchesType = collection.isTemplate;
        } else if (typeFilter === 'regular') {
          matchesType = !collection.isPinned && !collection.isTemplate;
        }

        return matchesText && matchesDomain && matchesStatus && matchesType;
      });

      // Hide other sections during filtered search
      document.getElementById('pinnedSection').style.display = 'none';
      document.getElementById('templatesSection').style.display = 'none';

      // Show filtered results
      const container = document.getElementById('recentCollections');
      if (filteredResults.length === 0) {
        container.innerHTML = '<div class="empty-state">No collections match your filters</div>';
      } else {
        container.innerHTML = filteredResults.map(collection => this.renderCompactCollection(collection)).join('');
      }

    } catch (error) {
      console.error('Error applying search filters:', error);
    }
  }

  async saveCurrentTabs() {
    try {
      const tabs = await chrome.tabs.query({ currentWindow: true });
      console.log('Saving tabs:', tabs.length, tabs);

      if (tabs.length === 0) {
        this.showToast('No tabs to save', 'warning');
        return;
      }

      const collectionName = this.promptForName('Enter collection name:');
      if (!collectionName) return;

      const collection = {
        id: Date.now().toString(),
        name: collectionName,
        tabs: tabs.map(tab => ({
          id: Date.now() + Math.random(),
          title: tab.title,
          url: tab.url,
          completed: false
        })),
        notes: '',
        color: 'blue',
        isPinned: false,
        isTemplate: false,
        accessCount: 0,
        lastAccessedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      console.log('Created collection:', collection);

      const { collections = [] } = await chrome.storage.local.get(['collections']);
      collections.unshift(collection);

      console.log('Saving collections:', collections.length, collections);
      await chrome.storage.local.set({ collections });

      // Verify save
      const { collections: savedCollections = [] } = await chrome.storage.local.get(['collections']);
      console.log('Verified save:', savedCollections.length, savedCollections);

      await this.loadRecentCollections();

      this.showToast(`Saved "${collectionName}" with ${tabs.length} tabs`, 'success');

    } catch (error) {
      console.error('Error saving tabs:', error);
      this.showToast('Error saving collection', 'error');
    }
  }

  setupFaviconErrorHandling() {
    // Handle favicon load errors with event delegation
    document.addEventListener('error', (e) => {
      if (e.target.tagName === 'IMG' && (
          e.target.classList.contains('preview-tab-favicon') ||
          e.target.classList.contains('current-tab-favicon')
        )) {
        e.target.style.display = 'none';
      }
    }, true); // Use capture phase to catch errors
  }

  setupKeyboardNavigation() {
    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      // Ctrl/Cmd + F - Focus search
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault();
        const searchInput = document.getElementById('quickSearch');
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        }
      }

      // Ctrl/Cmd + S - Save current tabs
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        this.saveCurrentTabs();
      }

      // Ctrl/Cmd + M - Open manager
      if ((e.ctrlKey || e.metaKey) && e.key === 'm') {
        e.preventDefault();
        chrome.tabs.create({ url: chrome.runtime.getURL('manager.html') });
        window.close();
      }

      // Tab navigation for collections
      if (e.key === 'Tab' && !e.shiftKey) {
        const collections = document.querySelectorAll('.collection-item-compact');
        if (collections.length > 0) {
          const focused = document.querySelector('.collection-item-compact:focus');
          if (focused) {
            e.preventDefault();
            const currentIndex = Array.from(collections).indexOf(focused);
            const nextIndex = (currentIndex + 1) % collections.length;
            collections[nextIndex].focus();
          } else if (document.activeElement === document.getElementById('quickSearch')) {
            e.preventDefault();
            collections[0].focus();
          }
        }
      }

      // Enter to restore focused collection
      if (e.key === 'Enter') {
        const focused = document.querySelector('.collection-item-compact:focus');
        if (focused) {
          const collectionId = focused.dataset.collectionId;
          if (collectionId) {
            this.restoreCollection(collectionId);
          }
        }
      }
    });

    // Make collection items focusable
    document.addEventListener('DOMContentLoaded', () => {
      const collections = document.querySelectorAll('.collection-item-compact');
      collections.forEach(collection => {
        collection.setAttribute('tabindex', '0');
        collection.setAttribute('role', 'button');
      });
    });
  }

  async debugInfo() {
    try {
      console.log('=== DEBUG INFO ===');

      // Test tabs permission
      const tabs = await chrome.tabs.query({});
      console.log('All tabs:', tabs.length, tabs);

      const currentTabs = await chrome.tabs.query({ active: true, currentWindow: true });
      console.log('Current tab:', currentTabs);

      // Test storage
      const storage = await chrome.storage.local.get(null);
      console.log('Storage contents:', storage);

      // Current tab info
      console.log('Instance current tab:', this.currentTab);

      this.showToast(`Debug: ${tabs.length} tabs, ${storage.collections?.length || 0} collections`, 'success');

      // Force reload collections
      await this.loadRecentCollections();
    } catch (error) {
      console.error('Debug error:', error);
      this.showToast(`Debug error: ${error.message}`, 'error');
    }
  }

  async loadCurrentTab() {
    try {
      // Try multiple approaches to get the current tab
      let currentTab;

      try {
        [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      } catch (e1) {
        try {
          [currentTab] = await chrome.tabs.query({ active: true });
        } catch (e2) {
          const tabs = await chrome.tabs.query({});
          currentTab = tabs.find(tab => tab.active) || tabs[0];
        }
      }

      if (currentTab) {
        this.currentTab = currentTab;
        this.renderCurrentTab();
      } else {
        document.getElementById('currentTabCard').innerHTML =
          '<div class="tab-loading">No active tab found</div>';
      }
    } catch (error) {
      console.error('Error loading current tab:', error);
      document.getElementById('currentTabCard').innerHTML =
        `<div class="tab-loading">Error: ${error.message}</div>`;
    }
  }

  renderCurrentTab() {
    const container = document.getElementById('currentTabCompact');
    if (!this.currentTab) {
      container.innerHTML = '<div class="tab-loading">No active tab found</div>';
      return;
    }

    console.log('Rendering current tab:', this.currentTab);

    const title = this.currentTab.title || 'Untitled Tab';
    const url = this.currentTab.url || 'about:blank';

    container.innerHTML = `
      <img class="current-tab-favicon" src="${this.getFaviconUrl(url)}">
      <div class="current-tab-title">${this.escapeHtml(title)}</div>
    `;
  }

  async loadQuickBookmarks() {
    try {
      const { bookmarks = [], quickBookmarkIds = [] } = await chrome.storage.local.get(['bookmarks', 'quickBookmarkIds']);

      // Get manually selected quick bookmarks first
      let quickBookmarks = [];
      if (quickBookmarkIds.length > 0) {
        quickBookmarks = quickBookmarkIds
          .map(id => bookmarks.find(b => b.id === id))
          .filter(bookmark => bookmark && bookmark.url && bookmark.title)
          .slice(0, 3);
      }

      // If we don't have 3 manual selections, fill with most accessed
      if (quickBookmarks.length < 3) {
        const autoBookmarks = bookmarks
          .filter(bookmark =>
            bookmark.url && bookmark.title &&
            !quickBookmarkIds.includes(bookmark.id)
          )
          .sort((a, b) => (b.accessCount || 0) - (a.accessCount || 0))
          .slice(0, 3 - quickBookmarks.length);

        quickBookmarks = [...quickBookmarks, ...autoBookmarks];
      }

      if (quickBookmarks.length > 0) {
        this.renderQuickBookmarks(quickBookmarks);
      }
    } catch (error) {
      console.error('Error loading quick bookmarks:', error);
    }
  }

  renderQuickBookmarks(bookmarks) {
    const quickBookmarksSection = document.getElementById('quickBookmarks');
    const container = quickBookmarksSection.querySelector('.quick-bookmarks-grid');

    if (bookmarks.length === 0) {
      quickBookmarksSection.style.display = 'none';
      return;
    }

    quickBookmarksSection.style.display = 'block';
    container.innerHTML = bookmarks.map(bookmark => `
      <div class="quick-bookmark-item" data-url="${bookmark.url}" title="${this.escapeHtml(bookmark.title)}">
        <img class="quick-bookmark-favicon"
             src="${this.getFaviconUrl(bookmark.url)}"
             alt=""
             onerror="this.style.display='none'">
        <div class="quick-bookmark-title">${this.escapeHtml(bookmark.title)}</div>
      </div>
    `).join('');

    // Add click handlers for quick bookmarks
    container.addEventListener('click', (e) => {
      const bookmarkItem = e.target.closest('.quick-bookmark-item');
      if (bookmarkItem) {
        const url = bookmarkItem.dataset.url;
        if (url) {
          // Update access count
          this.updateBookmarkAccess(url);
          // Open the bookmark
          chrome.tabs.create({ url, active: true });
          window.close();
        }
      }
    });
  }

  async updateBookmarkAccess(url) {
    try {
      const { bookmarks = [] } = await chrome.storage.local.get(['bookmarks']);
      const bookmark = bookmarks.find(b => b.url === url);
      if (bookmark) {
        bookmark.accessCount = (bookmark.accessCount || 0) + 1;
        bookmark.lastAccessedAt = new Date().toISOString();
        await chrome.storage.local.set({ bookmarks });
      }
    } catch (error) {
      console.error('Error updating bookmark access:', error);
    }
  }

  async addCurrentTabToBookmark() {
    if (!this.currentTab) {
      this.showToast('No current tab found', 'error');
      return;
    }

    try {
      // Get existing bookmarks and categories
      const { bookmarks = [], bookmarkCategories = [] } = await chrome.storage.local.get(['bookmarks', 'bookmarkCategories']);

      // Use default category if none exist
      let targetCategory = 'work';
      if (bookmarkCategories.length > 0) {
        targetCategory = bookmarkCategories[0].id;
      } else {
        // Create default categories if none exist
        const defaultCategories = [
          { id: 'work', name: 'Work', color: 'blue' },
          { id: 'personal', name: 'Personal', color: 'green' }
        ];
        await chrome.storage.local.set({ bookmarkCategories: defaultCategories });
      }

      const newBookmark = {
        id: Date.now().toString(),
        title: this.currentTab.title,
        url: this.currentTab.url,
        category: targetCategory,
        color: 'blue',
        createdAt: new Date().toISOString()
      };

      bookmarks.push(newBookmark);
      await chrome.storage.local.set({ bookmarks });

      this.showToast(`Added "${newBookmark.title}" to bookmarks!`, 'success');

      // Optional: Close popup after success
      setTimeout(() => window.close(), 1500);
    } catch (error) {
      console.error('Error adding bookmark:', error);
      this.showToast('Error adding bookmark', 'error');
    }
  }

  async moveTabToBookmarks(collectionId, tabId) {
    try {
      const { collections = [], bookmarks = [], bookmarkCategories = [] } =
        await chrome.storage.local.get(['collections', 'bookmarks', 'bookmarkCategories']);

      const collection = collections.find(c => c.id === collectionId);
      const tab = collection?.tabs.find(t => t.id.toString() === tabId);

      if (!tab) {
        this.showToast('Tab not found', 'error');
        return;
      }

      // Use default category if none exist
      let targetCategory = 'work';
      if (bookmarkCategories.length > 0) {
        targetCategory = bookmarkCategories[0].id;
      } else {
        // Create default categories if none exist
        const defaultCategories = [
          { id: 'work', name: 'Work', color: 'blue' },
          { id: 'personal', name: 'Personal', color: 'green' }
        ];
        await chrome.storage.local.set({ bookmarkCategories: defaultCategories });
      }

      const newBookmark = {
        id: Date.now().toString(),
        title: tab.title,
        url: tab.url,
        category: targetCategory,
        color: 'blue',
        createdAt: new Date().toISOString()
      };

      bookmarks.push(newBookmark);
      await chrome.storage.local.set({ bookmarks });

      this.showToast(`Added "${tab.title}" to bookmarks!`, 'success');
    } catch (error) {
      console.error('Error adding tab to bookmarks:', error);
      this.showToast('Error adding to bookmarks', 'error');
    }
  }

  async loadRecentCollections() {
    try {
      const { collections = [] } = await chrome.storage.local.get(['collections']);
      console.log('Loaded collections:', collections.length, collections);

      // Separate collections by type
      const pinnedCollections = collections.filter(c => c.isPinned);
      const templateCollections = collections.filter(c => c.isTemplate);
      const regularCollections = collections.filter(c => !c.isPinned && !c.isTemplate);

      // Sort regular collections by frequency and recency
      const sortedCollections = regularCollections.sort((a, b) => {
        const aScore = (a.accessCount || 0) * 2 + new Date(a.lastAccessedAt || a.createdAt).getTime() / 1000000;
        const bScore = (b.accessCount || 0) * 2 + new Date(b.lastAccessedAt || b.createdAt).getTime() / 1000000;
        return bScore - aScore;
      });

      // Render pinned collections
      this.renderPinnedCollections(pinnedCollections);

      // Render recent/frequent collections (top 5)
      this.renderRecentFrequentCollections(sortedCollections.slice(0, 5));

      // Render templates
      this.renderTemplateCollections(templateCollections);

    } catch (error) {
      console.error('Error loading collections:', error);
    }
  }

  renderPinnedCollections(collections) {
    const pinnedSection = document.getElementById('pinnedSection');
    const container = document.getElementById('pinnedCollections');

    if (collections.length === 0) {
      pinnedSection.style.display = 'none';
      return;
    }

    pinnedSection.style.display = 'block';
    container.innerHTML = collections.map(collection => this.renderCompactCollection(collection, true)).join('');
  }

  renderRecentFrequentCollections(collections) {
    const container = document.getElementById('recentCollections');

    if (collections.length === 0) {
      container.innerHTML = '<div class="empty-state">No collections yet. Save some tabs to get started!</div>';
      return;
    }

    container.innerHTML = collections.map(collection => this.renderCompactCollection(collection, false)).join('');
  }

  renderTemplateCollections(collections) {
    const templatesSection = document.getElementById('templatesSection');
    const container = document.getElementById('templateCollections');

    if (collections.length === 0) {
      templatesSection.style.display = 'none';
      return;
    }

    templatesSection.style.display = 'block';
    container.innerHTML = collections.map(collection => this.renderCompactCollection(collection, false, true)).join('');
  }

  renderCompactCollection(collection, isPinned = false, isTemplate = false) {
    const completedCount = collection.tabs.filter(tab => tab.completed).length;
    const progressPercent = collection.tabs.length > 0 ? (completedCount / collection.tabs.length) * 100 : 0;

    // Calculate time ago
    const timeAgo = this.getTimeAgo(collection.lastAccessedAt || collection.createdAt);
    const accessInfo = collection.accessCount > 0 ? `${collection.accessCount} uses` : 'New';

    return `
      <div class="collection-item-compact" data-collection-id="${collection.id}">
        ${isPinned ? '<div class="collection-pin-indicator"></div>' : ''}
        <div class="collection-info-compact">
          <div class="collection-name-compact">${this.escapeHtml(collection.name)}</div>
          <div class="collection-meta-compact">
            <span>${collection.tabs.length} tabs</span>
            <span>${Math.round(progressPercent)}% done</span>
            <span>${accessInfo}</span>
            <span>${timeAgo}</span>
            ${isTemplate ? '<span>🚀</span>' : ''}
          </div>
          ${isTemplate ? `
          <div class="collection-template-actions" style="margin-top: 6px; display: flex; gap: 6px;">
            <button class="template-action-btn create-from-template" data-collection-id="${collection.id}" title="Create new collection from template">
              📋 Create New
            </button>
            <button class="template-action-btn restore-template" data-collection-id="${collection.id}" title="Open template tabs">
              ↗️ Open
            </button>
          </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  getTimeAgo(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  }

  async restoreCollection(collectionId) {
    try {
      const { collections = [] } = await chrome.storage.local.get(['collections']);
      const collection = collections.find(c => c.id === collectionId);

      if (!collection) return;

      // Update access tracking
      collection.accessCount = (collection.accessCount || 0) + 1;
      collection.lastAccessedAt = new Date().toISOString();

      for (const tab of collection.tabs) {
        if (tab.url && !tab.url.startsWith('chrome://')) {
          await chrome.tabs.create({ url: tab.url, active: false });
        }
      }

      // Save updated access tracking
      await chrome.storage.local.set({ collections });

      this.showToast(`Restored "${collection.name}"`, 'success');
      setTimeout(() => window.close(), 1500);
    } catch (error) {
      console.error('Error restoring collection:', error);
      this.showToast('Error restoring collection', 'error');
    }
  }

  async createFromTemplate(templateId) {
    try {
      const { collections = [] } = await chrome.storage.local.get(['collections']);
      const template = collections.find(c => c.id === templateId);

      if (!template || !template.isTemplate) return;

      const collectionName = prompt(`Create new collection from "${template.name}":`, template.name.replace(' Template', ''));
      if (!collectionName) return;

      // Create a new collection based on the template
      const newCollection = {
        id: `collection_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        name: collectionName,
        tabs: template.tabs.map(tab => ({
          ...tab,
          id: `tab_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          completed: false // Reset completion status for new collection
        })),
        notes: template.notes || '',
        color: template.color || 'default',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isPinned: false,
        isTemplate: false,
        accessCount: 0,
        lastAccessedAt: null
      };

      collections.unshift(newCollection);
      await chrome.storage.local.set({ collections });

      this.showToast(`Created "${collectionName}" from template`, 'success');

      // Reload the collections to show the new one
      await this.loadRecentCollections();
    } catch (error) {
      console.error('Error creating from template:', error);
      this.showToast('Error creating from template', 'error');
    }
  }

  promptForName(message) {
    const name = prompt(message);
    if (name && name.trim()) {
      return name.trim();
    }
    return null;
  }

  showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;

    setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  }

  formatUrl(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname + (urlObj.pathname !== '/' ? urlObj.pathname : '');
    } catch {
      return url;
    }
  }

  getFaviconUrl(url) {
    try {
      const domain = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${domain}&sz=16`;
    } catch {
      return 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="%23999"><rect width="16" height="16" rx="2"/></svg>';
    }
  }

  togglePreview(collectionId) {
    const preview = document.getElementById(`preview-${collectionId}`);
    const isVisible = preview.classList.contains('show');

    // Hide all previews
    document.querySelectorAll('.preview-tooltip').forEach(p => p.classList.remove('show'));

    // Show this one if it wasn't visible
    if (!isVisible) {
      preview.classList.add('show');
    }
  }

  async moveTabToBookmarks(collectionId, tabId) {
    try {
      const { collections = [] } = await chrome.storage.local.get(['collections']);
      const collection = collections.find(c => c.id === collectionId);
      if (!collection) return;

      const tab = collection.tabs.find(t => t.id === tabId);
      if (!tab) return;

      // Get existing bookmarks
      const { bookmarks = [] } = await chrome.storage.local.get(['bookmarks']);

      // Create bookmark from tab
      const bookmark = {
        id: Date.now().toString(),
        title: tab.title,
        url: tab.url,
        category: 'work', // Default category
        color: 'blue', // Default color
        createdAt: new Date().toISOString()
      };

      // Add to bookmarks
      bookmarks.push(bookmark);
      await chrome.storage.local.set({ bookmarks });

      // Show success message
      this.showToast(`Added "${tab.title}" to bookmarks`, 'success');

    } catch (error) {
      console.error('Error moving tab to bookmarks:', error);
      this.showToast('Error adding to bookmarks', 'error');
    }
  }

  async toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

    document.documentElement.setAttribute('data-theme', newTheme);
    await chrome.storage.local.set({ theme: newTheme });

    this.updateThemeButton(newTheme);
  }

  async loadTheme() {
    try {
      const { theme = 'light' } = await chrome.storage.local.get(['theme']);
      document.documentElement.setAttribute('data-theme', theme);
      this.updateThemeButton(theme);
    } catch (error) {
      console.error('Error loading theme:', error);
    }
  }

  async toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

    document.documentElement.setAttribute('data-theme', newTheme);
    await chrome.storage.local.set({ theme: newTheme });

    this.updateThemeButton(newTheme);
  }

  updateThemeButton(theme) {
    const button = document.getElementById('themeToggle');
    button.textContent = theme === 'dark' ? '☀️' : '🌙';
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

const tabManager = new TabManager();