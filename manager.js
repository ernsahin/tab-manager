class CollectionManager {
  constructor() {
    this.collections = [];
    this.bookmarks = [];
    this.bookmarkCategories = [];
    this.currentEditingId = null;
    this.init();
  }

  async init() {
    await this.loadCollections();
    await this.loadBookmarks();
    this.setupEventListeners();
    this.renderCollections();
    this.renderBookmarks();
  }

  setupEventListeners() {
    // Main actions
    document.getElementById('saveCurrentTabs').addEventListener('click', () => {
      this.showSaveModal();
    });

    document.getElementById('importCollection').addEventListener('click', () => {
      this.importCollection();
    });

    document.getElementById('exportData').addEventListener('click', () => {
      this.exportData();
    });

    document.getElementById('smartGroup').addEventListener('click', () => {
      this.smartGroupTabs();
    });

    // Bookmark event listeners
    document.getElementById('addBookmark').addEventListener('click', () => {
      this.showBookmarkModal();
    });

    document.getElementById('addCategory').addEventListener('click', () => {
      this.showCategoryModal();
    });

    document.getElementById('cancelBookmark').addEventListener('click', () => {
      this.hideBookmarkModal();
    });

    document.getElementById('confirmBookmark').addEventListener('click', () => {
      this.saveBookmark();
    });

    document.getElementById('cancelCategory').addEventListener('click', () => {
      this.hideCategoryModal();
    });

    document.getElementById('confirmCategory').addEventListener('click', () => {
      this.saveCategory();
    });

    // Quick Bookmarks modal
    document.getElementById('manageQuickBookmarks').addEventListener('click', () => {
      this.showQuickBookmarksModal();
    });

    document.getElementById('cancelQuickBookmarks').addEventListener('click', () => {
      this.hideQuickBookmarksModal();
    });

    document.getElementById('confirmQuickBookmarks').addEventListener('click', () => {
      this.saveQuickBookmarks();
    });

    // Search
    document.getElementById('searchInput').addEventListener('input', (e) => {
      this.filterCollections(e.target.value);
    });

    // Save modal
    document.getElementById('cancelSave').addEventListener('click', () => {
      this.hideSaveModal();
    });

    document.getElementById('confirmSave').addEventListener('click', () => {
      this.saveCollection();
    });

    // Input validation
    document.getElementById('collectionName').addEventListener('input', (e) => {
      this.validateInput(e.target, 'nameValidation', 'nameCounter');
    });

    document.getElementById('collectionNotes').addEventListener('input', (e) => {
      this.updateCharCounter(e.target, 'notesCounter');
    });

    document.getElementById('editCollectionName').addEventListener('input', (e) => {
      this.validateInput(e.target, null, null);
    });

    // Edit modal
    document.getElementById('cancelEdit').addEventListener('click', () => {
      this.hideEditModal();
    });

    document.getElementById('confirmEdit').addEventListener('click', () => {
      this.updateCollection();
    });

    // Preview modal
    document.getElementById('cancelPreview').addEventListener('click', () => {
      this.hidePreviewModal();
    });

    document.getElementById('restoreFromPreview').addEventListener('click', () => {
      this.restoreFromPreview();
    });

    // Close modals on background click and ESC key
    document.getElementById('saveModal').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.hideSaveModal();
    });

    document.getElementById('editModal').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.hideEditModal();
    });

    document.getElementById('previewModal').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.hidePreviewModal();
    });

    document.getElementById('bookmarkModal').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.hideBookmarkModal();
    });

    document.getElementById('categoryModal').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.hideCategoryModal();
    });

    // Theme toggle
    document.getElementById('themeToggle').addEventListener('click', () => {
      this.toggleTheme();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      // Modal escape
      if (e.key === 'Escape') {
        this.hideSaveModal();
        this.hideEditModal();
        this.hidePreviewModal();
        this.hideBookmarkModal();
        this.hideCategoryModal();
      }

      // Global shortcuts (only when not typing in input)
      if (!e.target.matches('input, textarea')) {
        if (e.ctrlKey && e.key === 's') {
          e.preventDefault();
          this.showSaveModal();
        }
        if (e.ctrlKey && e.key === 'f') {
          e.preventDefault();
          document.getElementById('searchInput').focus();
        }
        if (e.key === 'n' && e.ctrlKey) {
          e.preventDefault();
          this.showSaveModal();
        }
        // Number keys 1-9 to restore collections
        if (/^[1-9]$/.test(e.key) && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          this.restoreCollectionByIndex(parseInt(e.key) - 1);
        }
        // 'd' to toggle dark mode
        if (e.key === 'd' && !e.ctrlKey) {
          e.preventDefault();
          this.toggleTheme();
        }
        // '?' to show keyboard shortcuts
        if (e.key === '?' && !e.ctrlKey) {
          e.preventDefault();
          this.toggleShortcutsHelp();
        }
      }
    });

    this.loadTheme();
    this.setupEventDelegation();
    this.setupDragAndDrop();
    this.setupFaviconErrorHandling();
  }

  setupEventDelegation() {
    // Use event delegation for all dynamically created elements
    document.addEventListener('click', (e) => {
      const action = e.target.dataset.action;
      const collectionId = e.target.dataset.collectionId;
      const url = e.target.dataset.url;

      // Handle bookmark item clicks (open URL)
      if (e.target.classList.contains('bookmark-item') && !e.target.closest('.bookmark-actions')) {
        const bookmarkUrl = e.target.dataset.bookmarkUrl;
        if (bookmarkUrl) {
          window.open(bookmarkUrl, '_blank');
        }
        return;
      }

      // Handle bookmark action buttons (prevent propagation)
      if (e.target.classList.contains('bookmark-action-btn')) {
        e.preventDefault();
        e.stopPropagation();
      }

      // Handle add to bookmarks button
      if (e.target.classList.contains('add-to-bookmarks')) {
        e.preventDefault();
        e.stopPropagation();
        const collectionId = e.target.dataset.collectionId;
        const tabId = e.target.dataset.tabId;
        if (collectionId && tabId) {
          this.moveTabToBookmarks(collectionId, tabId);
        }
        return;
      }

      switch (action) {
        case 'pin':
          if (collectionId) this.pinCollection(collectionId);
          break;
        case 'unpin':
          if (collectionId) this.unpinCollection(collectionId);
          break;
        case 'template':
          if (collectionId) this.saveAsTemplate(collectionId);
          break;
        case 'untemplate':
          if (collectionId) this.removeFromTemplates(collectionId);
          break;
        case 'create-from-template':
          if (collectionId) this.createFromTemplate(collectionId);
          break;
        case 'restore':
          if (collectionId) this.restoreCollection(collectionId);
          break;
        case 'edit':
          if (collectionId) this.editCollection(collectionId);
          break;
        case 'delete':
          if (collectionId) this.deleteCollection(collectionId);
          break;
        case 'open-tab':
          if (url) window.open(url, '_blank');
          break;
        case 'edit-bookmark':
          if (collectionId) this.editBookmark(collectionId);
          break;
        case 'delete-bookmark':
          if (collectionId) this.deleteBookmark(collectionId);
          break;
        case 'delete-category':
          if (collectionId) this.deleteBookmarkCategory(collectionId);
          break;
      }
    });

    // Handle checkbox changes
    document.addEventListener('change', (e) => {
      if (e.target.classList.contains('tab-checkbox')) {
        const collectionId = e.target.dataset.collectionId;
        const tabId = e.target.dataset.tabId;
        if (collectionId && tabId) {
          this.toggleTabCompletion(collectionId, tabId);
        }
      }
    });

    // Handle inline editing
    document.addEventListener('blur', (e) => {
      if (e.target.dataset.action === 'inline-edit') {
        const collectionId = e.target.dataset.collectionId;
        const newName = e.target.value;
        if (collectionId && newName) {
          this.updateCollectionName(collectionId, newName);
        }
      }
    }, true);

    document.addEventListener('keydown', (e) => {
      if (e.target.dataset.action === 'inline-edit' && e.key === 'Enter') {
        e.target.blur();
      }
    });

    // Handle color picker
    document.addEventListener('click', (e) => {
      if (e.target.classList.contains('color-option')) {
        this.selectColor(e.target);
      }
    });
  }

  async loadCollections() {
    try {
      const { collections = [] } = await chrome.storage.local.get(['collections']);
      this.collections = collections;
    } catch (error) {
      console.error('Error loading collections:', error);
    }
  }

  async loadBookmarks() {
    try {
      const { bookmarks = [], bookmarkCategories = [] } = await chrome.storage.local.get(['bookmarks', 'bookmarkCategories']);
      this.bookmarks = bookmarks;
      this.bookmarkCategories = bookmarkCategories;

      // Initialize default categories if none exist
      if (this.bookmarkCategories.length === 0) {
        this.bookmarkCategories = [
          { id: 'work', name: 'Work', color: 'blue' },
          { id: 'personal', name: 'Personal', color: 'green' },
          { id: 'learning', name: 'Learning', color: 'purple' },
          { id: 'entertainment', name: 'Entertainment', color: 'orange' },
          { id: 'tools', name: 'Tools', color: 'gray' }
        ];
        await this.saveBookmarks();
      }
    } catch (error) {
      console.error('Error loading bookmarks:', error);
    }
  }

  async saveCollections() {
    try {
      await chrome.storage.local.set({ collections: this.collections });
    } catch (error) {
      console.error('Error saving collections:', error);
    }
  }

  async saveBookmarks() {
    try {
      await chrome.storage.local.set({
        bookmarks: this.bookmarks,
        bookmarkCategories: this.bookmarkCategories
      });
    } catch (error) {
      console.error('Error saving bookmarks:', error);
    }
  }

  async showSaveModal() {
    try {
      const tabs = await chrome.tabs.query({ currentWindow: true });
      if (tabs.length === 0) {
        alert('No tabs to save');
        return;
      }

      document.getElementById('collectionName').value = '';
      document.getElementById('collectionNotes').value = '';
      document.getElementById('saveModal').style.display = 'block';
      document.getElementById('collectionName').focus();
      this.setupModalValidation();
    } catch (error) {
      console.error('Error getting tabs:', error);
    }
  }

  hideSaveModal() {
    document.getElementById('saveModal').style.display = 'none';
  }

  async saveCollection() {
    const name = document.getElementById('collectionName').value.trim();
    const notes = document.getElementById('collectionNotes').value.trim();

    if (!name) {
      this.showToast('Please enter a collection name', 'warning');
      return;
    }

    if (name.length < 2) {
      this.showToast('Collection name must be at least 2 characters', 'warning');
      return;
    }

    try {
      const tabs = await chrome.tabs.query({ currentWindow: true });

      const collection = {
        id: Date.now().toString(),
        name,
        notes,
        tabs: tabs.map(tab => ({
          id: Date.now() + Math.random(),
          title: tab.title,
          url: tab.url,
          completed: false
        })),
        notes,
        color: this.getSelectedColor('colorPicker'),
        isPinned: false,
        isTemplate: false,
        accessCount: 0,
        lastAccessedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      this.collections.unshift(collection);
      await this.saveCollections();
      this.renderCollections();
      this.hideSaveModal();
      this.showToast(`Saved "${name}" with ${tabs.length} tabs`, 'success');

    } catch (error) {
      console.error('Error saving collection:', error);
      this.showToast('Error saving collection', 'error');
    }
  }

  renderCollections() {
    const container = document.getElementById('collectionList');

    if (this.collections.length === 0) {
      container.innerHTML = '<div class="empty-state">No collections yet. Save your current tabs to get started!</div>';
      return;
    }

    const sortedCollections = [...this.collections].sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;

      if (a.isTemplate && !b.isTemplate) return -1;
      if (!a.isTemplate && b.isTemplate) return 1;

      const now = Date.now();
      const aScore = (a.accessCount || 0) + (a.lastAccessedAt ? (now - a.lastAccessedAt) < 86400000 ? 10 : 5 : 0);
      const bScore = (b.accessCount || 0) + (b.lastAccessedAt ? (now - b.lastAccessedAt) < 86400000 ? 10 : 5 : 0);

      if (aScore !== bScore) return bScore - aScore;

      return (b.lastAccessedAt || b.createdAt) - (a.lastAccessedAt || a.createdAt);
    });

    container.innerHTML = sortedCollections.map(collection => this.renderCollection(collection)).join('');
  }

  renderCollection(collection) {
    const completedCount = collection.tabs.filter(tab => tab.completed).length;
    const progressPercent = collection.tabs.length > 0 ? (completedCount / collection.tabs.length) * 100 : 0;

    const colorClass = collection.color && collection.color !== 'default' ? `color-${collection.color} has-color` : '';

    return `
      <div class="collection-item collection-container ${colorClass}" data-id="${collection.id}">
        <div class="collection-header">
          <div class="collection-info">
            <input type="text" class="inline-edit collection-name" value="${this.escapeHtml(collection.name)}"
                   data-collection-id="${collection.id}" data-action="inline-edit">
            <div class="collection-meta">
              ${collection.tabs.length} tabs • ${completedCount} completed •
              Created ${new Date(collection.createdAt).toLocaleDateString()}
            </div>
            <div class="progress-bar">
              <div class="progress-fill" style="width: ${progressPercent}%"></div>
            </div>
          </div>
          <div class="collection-actions">
            <button class="button button-small ${collection.isPinned ? 'button-warning' : 'button-secondary'}"
                    data-action="${collection.isPinned ? 'unpin' : 'pin'}"
                    data-collection-id="${collection.id}"
                    title="${collection.isPinned ? 'Unpin collection' : 'Pin collection'}">
              ${collection.isPinned ? '📌' : '📍'}
            </button>
            <button class="button button-small ${collection.isTemplate ? 'button-success' : 'button-secondary'}"
                    data-action="${collection.isTemplate ? 'untemplate' : 'template'}"
                    data-collection-id="${collection.id}"
                    title="${collection.isTemplate ? 'Remove from templates' : 'Save as template'}">
              ${collection.isTemplate ? '🚀' : '📄'}
            </button>
            <button class="button button-small button-secondary" data-action="restore" data-collection-id="${collection.id}">
              Restore
            </button>
            ${collection.isTemplate ? `
            <button class="button button-small button-primary" data-action="create-from-template" data-collection-id="${collection.id}">
              Create New
            </button>
            ` : ''}
            <button class="button button-small button-secondary" data-action="edit" data-collection-id="${collection.id}">
              Edit
            </button>
            <button class="button button-small button-secondary" data-action="delete" data-collection-id="${collection.id}">
              Delete
            </button>
          </div>
        </div>

        ${collection.notes ? `
          <div class="notes-section">
            <div class="form-label">Notes:</div>
            <div class="text-small">${this.escapeHtml(collection.notes)}</div>
          </div>
        ` : ''}

        <div class="tab-grid">
          ${collection.tabs.map(tab => `
            <div class="tab-card"
                 draggable="true"
                 data-drag-type="tab"
                 data-collection-id="${collection.id}"
                 data-tab-id="${tab.id}"
                 data-tab-title="${this.escapeHtml(tab.title)}"
                 data-tab-url="${tab.url}">
              <div class="tab-card-header">
                <input type="checkbox" class="checkbox tab-checkbox" ${tab.completed ? 'checked' : ''}
                       data-collection-id="${collection.id}" data-tab-id="${tab.id}">
                <div class="tab-status ${tab.completed ? 'completed' : 'pending'}">
                  ${tab.completed ? '✓' : '○'}
                </div>
                <div class="tab-actions">
                  <button class="tab-action-btn add-to-bookmarks"
                          data-collection-id="${collection.id}"
                          data-tab-id="${tab.id}"
                          title="Add to bookmarks">📌</button>
                </div>
              </div>
              <a href="${tab.url}" class="tab-content ${tab.completed ? 'tab-completed' : ''}" target="_blank">
                <div class="tab-favicon-container">
                  <img class="tab-favicon" src="${this.getFaviconUrl(tab.url)}">
                </div>
                <div class="tab-info">
                  <div class="tab-title">${this.escapeHtml(tab.title)}</div>
                  <div class="tab-url">${this.escapeHtml(this.formatUrl(tab.url))}</div>
                </div>
              </a>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  async restoreCollection(collectionId) {
    const collection = this.collections.find(c => c.id === collectionId);
    if (!collection) return;

    try {
      // Update access tracking
      collection.accessCount = (collection.accessCount || 0) + 1;
      collection.lastAccessedAt = new Date().toISOString();

      for (const tab of collection.tabs) {
        if (tab.url && !tab.url.startsWith('chrome://')) {
          await chrome.tabs.create({ url: tab.url, active: false });
        }
      }

      // Save updated access tracking
      await this.saveCollections();
      this.showToast(`Restored "${collection.name}" with ${collection.tabs.length} tabs`, 'success');
    } catch (error) {
      console.error('Error restoring collection:', error);
      this.showToast('Error restoring collection', 'error');
    }
  }

  editCollection(collectionId) {
    const collection = this.collections.find(c => c.id === collectionId);
    if (!collection) return;

    this.currentEditingId = collectionId;
    document.getElementById('editCollectionName').value = collection.name;
    document.getElementById('editCollectionNotes').value = collection.notes || '';
    this.setSelectedColor('editColorPicker', collection.color || 'default');
    document.getElementById('editModal').style.display = 'block';
    document.getElementById('editCollectionName').focus();
    this.setupModalValidation();
  }

  hideEditModal() {
    document.getElementById('editModal').style.display = 'none';
    this.currentEditingId = null;
  }

  async updateCollection() {
    if (!this.currentEditingId) return;

    const name = document.getElementById('editCollectionName').value.trim();
    const notes = document.getElementById('editCollectionNotes').value.trim();

    if (!name) {
      this.showToast('Please enter a collection name', 'warning');
      return;
    }

    if (name.length < 2) {
      this.showToast('Collection name must be at least 2 characters', 'warning');
      return;
    }

    const collection = this.collections.find(c => c.id === this.currentEditingId);
    if (collection) {
      collection.name = name;
      collection.notes = notes;
      collection.color = this.getSelectedColor('editColorPicker');
      collection.updatedAt = new Date().toISOString();

      await this.saveCollections();
      this.renderCollections();
      this.hideEditModal();
      this.showToast(`Updated "${name}"`, 'success');
    }
  }

  async pinCollection(collectionId) {
    const collection = this.collections.find(c => c.id === collectionId);
    if (!collection) return;

    collection.isPinned = true;
    collection.updatedAt = new Date().toISOString();

    await this.saveCollections();
    this.renderCollections();
    this.showToast(`Pinned "${collection.name}" to top`, 'success');
  }

  async unpinCollection(collectionId) {
    const collection = this.collections.find(c => c.id === collectionId);
    if (!collection) return;

    collection.isPinned = false;
    collection.updatedAt = new Date().toISOString();

    await this.saveCollections();
    this.renderCollections();
    this.showToast(`Unpinned "${collection.name}"`, 'success');
  }

  async saveAsTemplate(collectionId) {
    const collection = this.collections.find(c => c.id === collectionId);
    if (!collection) return;

    const templateName = prompt(`Save "${collection.name}" as template:`, collection.name + ' Template');
    if (!templateName) return;

    // Create a copy for template
    const template = {
      ...collection,
      id: Date.now().toString(),
      name: templateName,
      isTemplate: true,
      isPinned: false,
      accessCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.collections.unshift(template);
    await this.saveCollections();
    this.renderCollections();
    this.showToast(`Saved "${templateName}" as template`, 'success');
  }

  async removeFromTemplates(collectionId) {
    const collection = this.collections.find(c => c.id === collectionId);
    if (!collection) return;

    if (!confirm(`Remove "${collection.name}" from templates?`)) {
      return;
    }

    collection.isTemplate = false;
    collection.updatedAt = new Date().toISOString();

    await this.saveCollections();
    this.renderCollections();
    this.showToast(`Removed "${collection.name}" from templates`, 'success');
  }

  async createFromTemplate(templateId) {
    const template = this.collections.find(c => c.id === templateId);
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

    this.collections.unshift(newCollection);
    await this.saveCollections();
    this.renderCollections();

    this.showToast(`Created "${collectionName}" from template`, 'success');
  }

  async deleteCollection(collectionId) {
    const collection = this.collections.find(c => c.id === collectionId);
    if (!collection) return;

    if (!confirm(`Are you sure you want to delete "${collection.name}"?`)) return;

    this.collections = this.collections.filter(c => c.id !== collectionId);
    await this.saveCollections();
    this.renderCollections();
    this.showToast(`Deleted "${collection.name}"`, 'success');
  }

  async toggleTabCompletion(collectionId, tabId) {
    const collection = this.collections.find(c => c.id === collectionId);
    if (!collection) return;

    const tab = collection.tabs.find(t => t.id == tabId);
    if (tab) {
      tab.completed = !tab.completed;
      collection.updatedAt = new Date().toISOString();
      await this.saveCollections();
      this.renderCollections();
    }
  }

  filterCollections(searchTerm) {
    const term = searchTerm.toLowerCase();
    const collectionItems = document.querySelectorAll('.collection-item');

    collectionItems.forEach(item => {
      const collection = this.collections.find(c => c.id === item.dataset.id);
      if (!collection) return;

      const matchesName = collection.name.toLowerCase().includes(term);
      const matchesNotes = collection.notes.toLowerCase().includes(term);
      const matchesTabs = collection.tabs.some(tab =>
        tab.title.toLowerCase().includes(term) ||
        tab.url.toLowerCase().includes(term)
      );

      item.style.display = (matchesName || matchesNotes || matchesTabs) ? 'block' : 'none';
    });
  }

  importCollection() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const data = JSON.parse(e.target.result);
          if (data.collections && Array.isArray(data.collections)) {
            this.collections.push(...data.collections);
            await this.saveCollections();
            this.renderCollections();
            this.showToast('Collections imported successfully!', 'success');
          } else {
            this.showToast('Invalid file format', 'error');
          }
        } catch (error) {
          console.error('Import error:', error);
          this.showToast('Error importing file', 'error');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  exportData() {
    const data = {
      collections: this.collections,
      exportedAt: new Date().toISOString()
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `tab-collections-${new Date().toISOString().split('T')[0]}.json`;
    a.click();

    URL.revokeObjectURL(url);
    this.showToast('Data exported successfully!', 'success');
  }

  async updateCollectionName(collectionId, newName) {
    const collection = this.collections.find(c => c.id === collectionId);
    if (!collection || !newName.trim() || newName.trim() === collection.name) return;

    collection.name = newName.trim();
    collection.updatedAt = new Date().toISOString();
    await this.saveCollections();
    this.renderCollections();
    this.showToast('Collection name updated', 'success');
  }

  validateInput(input, feedbackId, counterId) {
    const value = input.value;
    const maxLength = input.maxLength;

    if (counterId) {
      this.updateCharCounter(input, counterId);
    }

    if (feedbackId) {
      const feedback = document.getElementById(feedbackId);
      if (value.length === 0) {
        feedback.textContent = '';
        input.classList.remove('input-success', 'input-error');
      } else if (value.length < 2) {
        feedback.textContent = 'Too short';
        input.classList.add('input-error');
        input.classList.remove('input-success');
      } else {
        feedback.textContent = '✓';
        input.classList.add('input-success');
        input.classList.remove('input-error');
      }
    }
  }

  updateCharCounter(input, counterId) {
    const counter = document.getElementById(counterId);
    const current = input.value.length;
    const max = input.maxLength;
    const remaining = max - current;

    counter.textContent = `${current}/${max}`;

    if (remaining < 10) {
      counter.classList.add('warning');
      counter.classList.remove('error');
    } else if (remaining < 0) {
      counter.classList.add('error');
      counter.classList.remove('warning');
    } else {
      counter.classList.remove('warning', 'error');
    }
  }

  showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;

    setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  }

  setupModalValidation() {
    // Reset validation states
    const inputs = document.querySelectorAll('.input, .textarea');
    inputs.forEach(input => {
      input.classList.remove('input-success', 'input-error');
    });

    // Update character counters
    const nameInput = document.getElementById('collectionName');
    const notesInput = document.getElementById('collectionNotes');

    if (nameInput) {
      this.updateCharCounter(nameInput, 'nameCounter');
    }
    if (notesInput) {
      this.updateCharCounter(notesInput, 'notesCounter');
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

  formatUrl(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname + (urlObj.pathname !== '/' ? urlObj.pathname : '');
    } catch {
      return url;
    }
  }

  showPreviewModal(collectionId) {
    const collection = this.collections.find(c => c.id === collectionId);
    if (!collection) return;

    this.currentPreviewId = collectionId;
    document.getElementById('previewTitle').textContent = `Preview: ${collection.name}`;

    const completedCount = collection.tabs.filter(tab => tab.completed).length;
    const progressPercent = collection.tabs.length > 0 ? (completedCount / collection.tabs.length) * 100 : 0;

    document.getElementById('previewContent').innerHTML = `
      <div class="collection-meta" style="margin-bottom: 16px;">
        ${collection.tabs.length} tabs • ${completedCount} completed • ${Math.round(progressPercent)}% done
      </div>

      ${collection.notes ? `
        <div class="notes-section" style="margin-bottom: 16px;">
          <strong>Notes:</strong><br>
          ${this.escapeHtml(collection.notes)}
        </div>
      ` : ''}

      <div class="tab-list" style="max-height: 300px; overflow-y: auto;">
        ${collection.tabs.map(tab => `
          <div class="tab-item" style="padding: 8px 0;">
            <div style="display: flex; align-items: center; gap: 8px; width: 100%;">
              <input type="checkbox" ${tab.completed ? 'checked' : ''} disabled style="opacity: 0.5;">
              <img class="tab-favicon" src="${this.getFaviconUrl(tab.url)}">
              <div style="flex: 1; overflow: hidden;">
                <div style="font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; ${tab.completed ? 'text-decoration: line-through; opacity: 0.6;' : ''}">
                  ${this.escapeHtml(tab.title)}
                </div>
                <div style="color: var(--text-muted); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                  ${this.escapeHtml(this.formatUrl(tab.url))}
                </div>
              </div>
              <button class="button button-small button-secondary" data-action="open-tab" data-url="${tab.url}">
                Open
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    document.getElementById('previewModal').style.display = 'block';
  }

  hidePreviewModal() {
    document.getElementById('previewModal').style.display = 'none';
    this.currentPreviewId = null;
  }

  async restoreFromPreview() {
    if (!this.currentPreviewId) return;

    await this.restoreCollection(this.currentPreviewId);
    this.hidePreviewModal();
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

  updateThemeButton(theme) {
    const button = document.getElementById('themeToggle');
    button.textContent = theme === 'dark' ? '☀️' : '🌙';
  }

  restoreCollectionByIndex(index) {
    if (index < 0 || index >= this.collections.length) return;

    const collection = this.collections[index];
    this.restoreCollection(collection.id);
    this.showToast(`Restored "${collection.name}" (${index + 1})`, 'success');
  }

  toggleShortcutsHelp() {
    const help = document.getElementById('shortcutsHelp');
    const isVisible = help.style.display !== 'none';
    help.style.display = isVisible ? 'none' : 'block';

    if (!isVisible) {
      // Close on click outside
      setTimeout(() => {
        document.addEventListener('click', (e) => {
          if (!help.contains(e.target)) {
            help.style.display = 'none';
          }
        }, { once: true });
      }, 100);
    }
  }

  selectColor(colorElement) {
    const picker = colorElement.parentElement;
    picker.querySelectorAll('.color-option').forEach(opt => opt.classList.remove('selected'));
    colorElement.classList.add('selected');
  }

  getSelectedColor(pickerId) {
    const selected = document.querySelector(`#${pickerId} .color-option.selected`);
    return selected ? selected.dataset.color : 'default';
  }

  setSelectedColor(pickerId, color) {
    const picker = document.getElementById(pickerId);
    picker.querySelectorAll('.color-option').forEach(opt => opt.classList.remove('selected'));
    const colorOption = picker.querySelector(`[data-color="${color}"]`);
    if (colorOption) {
      colorOption.classList.add('selected');
    }
  }

  async smartGroupTabs() {
    try {
      const tabs = await chrome.tabs.query({ currentWindow: true });
      if (tabs.length === 0) {
        this.showToast('No tabs to group', 'warning');
        return;
      }

      const groups = this.groupTabsByDomain(tabs);
      let createdCount = 0;

      for (const [domain, domainTabs] of Object.entries(groups)) {
        if (domainTabs.length > 1) { // Only create collections for domains with multiple tabs
          const collection = {
            id: Date.now().toString() + Math.random(),
            name: this.generateCollectionName(domain),
            tabs: domainTabs.map(tab => ({
              id: Date.now() + Math.random(),
              title: tab.title,
              url: tab.url,
              completed: false
            })),
            notes: `Auto-grouped ${domainTabs.length} tabs from ${domain}`,
            color: this.getDomainColor(domain),
            isPinned: false,
            isTemplate: false,
            accessCount: 0,
            lastAccessedAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };

          this.collections.unshift(collection);
          createdCount++;
        }
      }

      if (createdCount > 0) {
        await this.saveCollections();
        this.renderCollections();
        this.showToast(`Created ${createdCount} smart collections!`, 'success');
      } else {
        this.showToast('No suitable groups found (need 2+ tabs per domain)', 'warning');
      }
    } catch (error) {
      console.error('Error in smart grouping:', error);
      this.showToast('Error creating smart groups', 'error');
    }
  }

  groupTabsByDomain(tabs) {
    const groups = {};

    tabs.forEach(tab => {
      const domain = this.extractDomain(tab.url);
      if (!groups[domain]) {
        groups[domain] = [];
      }
      groups[domain].push(tab);
    });

    return groups;
  }

  extractDomain(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.replace('www.', '');
    } catch {
      return 'unknown';
    }
  }

  generateCollectionName(domain) {
    const domainNames = {
      'github.com': 'GitHub Projects',
      'stackoverflow.com': 'Stack Overflow',
      'youtube.com': 'YouTube Videos',
      'google.com': 'Google Search',
      'reddit.com': 'Reddit Posts',
      'twitter.com': 'Twitter',
      'x.com': 'X (Twitter)',
      'linkedin.com': 'LinkedIn',
      'facebook.com': 'Facebook',
      'instagram.com': 'Instagram',
      'amazon.com': 'Amazon Shopping',
      'netflix.com': 'Netflix',
      'spotify.com': 'Spotify Music',
      'discord.com': 'Discord',
      'slack.com': 'Slack Workspace',
      'notion.so': 'Notion Pages',
      'figma.com': 'Figma Designs',
      'medium.com': 'Medium Articles',
      'dev.to': 'Dev.to Articles'
    };

    return domainNames[domain] || `${domain.charAt(0).toUpperCase() + domain.slice(1)} Tabs`;
  }

  getDomainColor(domain) {
    const domainColors = {
      'github.com': 'gray',
      'stackoverflow.com': 'orange',
      'youtube.com': 'red',
      'google.com': 'blue',
      'reddit.com': 'orange',
      'twitter.com': 'blue',
      'x.com': 'gray',
      'linkedin.com': 'blue',
      'facebook.com': 'blue',
      'instagram.com': 'pink',
      'amazon.com': 'orange',
      'netflix.com': 'red',
      'spotify.com': 'green',
      'discord.com': 'indigo',
      'slack.com': 'purple',
      'notion.so': 'gray',
      'figma.com': 'purple',
      'medium.com': 'green',
      'dev.to': 'purple'
    };

    const colors = ['blue', 'green', 'purple', 'pink', 'orange', 'red', 'indigo', 'gray'];
    return domainColors[domain] || colors[domain.length % colors.length];
  }

  // Bookmark Management Methods
  renderBookmarks() {
    const container = document.getElementById('bookmarkCategories');

    if (this.bookmarkCategories.length === 0) {
      container.innerHTML = '<div class="empty-bookmarks">No bookmarks yet. Click "Add Bookmark" to get started!</div>';
      return;
    }

    container.innerHTML = this.bookmarkCategories.map(category => {
      const categoryBookmarks = this.bookmarks.filter(b => b.category === category.id);

      return `
        <div class="bookmark-category">
          <div class="category-header">
            <div class="category-name">
              <div class="category-color-dot color-${category.color}"></div>
              ${this.escapeHtml(category.name)}
              <span class="text-muted">(${categoryBookmarks.length})</span>
            </div>
            <div class="category-actions">
              <button class="button button-small button-secondary" data-action="delete-category" data-collection-id="${category.id}">
                Delete
              </button>
            </div>
          </div>
          <div class="bookmark-grid">
            ${categoryBookmarks.length > 0 ?
              categoryBookmarks.map(bookmark => this.renderBookmark(bookmark)).join('') :
              '<div class="empty-category">No bookmarks in this category yet</div>'
            }
          </div>
        </div>
      `;
    }).join('');
  }

  renderBookmark(bookmark) {
    const favicon = bookmark.title.charAt(0).toUpperCase();

    return `
      <div class="bookmark-item"
           draggable="true"
           data-bookmark-id="${bookmark.id}"
           data-category-id="${bookmark.category}"
           data-bookmark-url="${bookmark.url}">
        <div class="bookmark-favicon color-${bookmark.color}">
          ${favicon}
        </div>
        <div class="bookmark-info">
          <div class="bookmark-title">${this.escapeHtml(bookmark.title)}</div>
        </div>
        <div class="bookmark-actions">
          <button class="bookmark-action-btn" data-action="edit-bookmark" data-collection-id="${bookmark.id}">
            ✏️
          </button>
          <button class="bookmark-action-btn" data-action="delete-bookmark" data-collection-id="${bookmark.id}">
            🗑️
          </button>
        </div>
      </div>
    `;
  }

  showBookmarkModal() {
    document.getElementById('bookmarkTitle').value = '';
    document.getElementById('bookmarkUrl').value = '';
    this.updateBookmarkCategorySelect();
    this.setSelectedColor('bookmarkColorPicker', 'blue');
    document.getElementById('bookmarkModal').style.display = 'block';
    document.getElementById('bookmarkTitle').focus();
  }

  hideBookmarkModal() {
    document.getElementById('bookmarkModal').style.display = 'none';
  }

  showCategoryModal() {
    document.getElementById('categoryName').value = '';
    this.setSelectedColor('categoryColorPicker', 'blue');
    document.getElementById('categoryModal').style.display = 'block';
    document.getElementById('categoryName').focus();
  }

  hideCategoryModal() {
    document.getElementById('categoryModal').style.display = 'none';
  }

  async saveBookmark() {
    const title = document.getElementById('bookmarkTitle').value.trim();
    const url = document.getElementById('bookmarkUrl').value.trim();
    const category = document.getElementById('bookmarkCategory').value;
    const color = this.getSelectedColor('bookmarkColorPicker');

    if (!title || !url) {
      this.showToast('Please fill in title and URL', 'warning');
      return;
    }

    if (!this.isValidUrl(url)) {
      this.showToast('Please enter a valid URL', 'warning');
      return;
    }

    const bookmark = {
      id: Date.now().toString(),
      title,
      url,
      category,
      color,
      createdAt: new Date().toISOString()
    };

    this.bookmarks.push(bookmark);
    await this.saveBookmarks();
    this.renderBookmarks();
    this.hideBookmarkModal();
    this.showToast(`Added "${title}" to bookmarks`, 'success');
  }

  async moveTabToBookmarks(collectionId, tabId) {
    try {
      const collection = this.collections.find(c => c.id === collectionId);
      if (!collection) return;

      const tab = collection.tabs.find(t => t.id === tabId);
      if (!tab) return;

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
      this.bookmarks.push(bookmark);
      await this.saveBookmarks();
      this.renderBookmarks();

      // Show success message
      this.showToast(`Added "${tab.title}" to bookmarks`, 'success');

    } catch (error) {
      console.error('Error moving tab to bookmarks:', error);
      this.showToast('Error adding to bookmarks', 'error');
    }
  }

  async moveTabToBookmarkCategory(tabData, targetCategoryId) {
    try {
      // Find the target category
      const targetCategory = this.bookmarkCategories.find(cat => cat.id === targetCategoryId);
      if (!targetCategory) return;

      // Create bookmark from tab data
      const bookmark = {
        id: Date.now().toString(),
        title: tabData.title,
        url: tabData.url,
        category: targetCategoryId,
        color: targetCategory.color || 'blue',
        createdAt: new Date().toISOString()
      };

      // Add to bookmarks
      this.bookmarks.push(bookmark);
      await this.saveBookmarks();
      this.renderBookmarks();

      // Show success message
      this.showToast(`Added "${tabData.title}" to ${targetCategory.name}`, 'success');

    } catch (error) {
      console.error('Error moving tab to bookmark category:', error);
      this.showToast('Error adding to bookmarks', 'error');
    }
  }

  async saveCategory() {
    const name = document.getElementById('categoryName').value.trim();
    const color = this.getSelectedColor('categoryColorPicker');

    if (!name) {
      this.showToast('Please enter a category name', 'warning');
      return;
    }

    const category = {
      id: Date.now().toString(),
      name,
      color
    };

    this.bookmarkCategories.push(category);
    await this.saveBookmarks();
    this.renderBookmarks();
    this.hideCategoryModal();
    this.showToast(`Added "${name}" category`, 'success');
  }

  async deleteBookmark(bookmarkId) {
    const bookmark = this.bookmarks.find(b => b.id === bookmarkId);
    if (!bookmark) return;

    if (!confirm(`Delete bookmark "${bookmark.title}"?`)) return;

    this.bookmarks = this.bookmarks.filter(b => b.id !== bookmarkId);
    await this.saveBookmarks();
    this.renderBookmarks();
    this.showToast('Bookmark deleted', 'success');
  }

  async deleteBookmarkCategory(categoryId) {
    const category = this.bookmarkCategories.find(c => c.id === categoryId);
    if (!category) return;

    const categoryBookmarks = this.bookmarks.filter(b => b.category === categoryId);
    const confirmMsg = categoryBookmarks.length > 0 ?
      `Delete "${category.name}" category and its ${categoryBookmarks.length} bookmarks?` :
      `Delete "${category.name}" category?`;

    if (!confirm(confirmMsg)) return;

    this.bookmarkCategories = this.bookmarkCategories.filter(c => c.id !== categoryId);
    this.bookmarks = this.bookmarks.filter(b => b.category !== categoryId);
    await this.saveBookmarks();
    this.renderBookmarks();
    this.showToast('Category deleted', 'success');
  }

  updateBookmarkCategorySelect() {
    const select = document.getElementById('bookmarkCategory');
    select.innerHTML = this.bookmarkCategories.map(category =>
      `<option value="${category.id}">${category.name}</option>`
    ).join('');
  }

  isValidUrl(string) {
    try {
      new URL(string);
      return true;
    } catch {
      return false;
    }
  }

  setupFaviconErrorHandling() {
    // Handle favicon load errors with event delegation
    document.addEventListener('error', (e) => {
      if (e.target.tagName === 'IMG' && (
          e.target.classList.contains('tab-favicon') ||
          e.target.classList.contains('preview-tab-favicon')
        )) {
        e.target.style.display = 'none';
        // If it's in a favicon container, hide the container too
        const container = e.target.closest('.tab-favicon-container');
        if (container) {
          container.style.display = 'none';
        }
      }
    }, true); // Use capture phase to catch errors
  }

  setupDragAndDrop() {
    let draggedElement = null;
    let draggedType = null;

    // Handle drag start
    document.addEventListener('dragstart', (e) => {
      if (e.target.classList.contains('bookmark-item')) {
        draggedElement = e.target;
        draggedType = 'bookmark';
        e.target.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', e.target.dataset.bookmarkId);
      } else if (e.target.classList.contains('tab-card')) {
        draggedElement = e.target;
        draggedType = 'tab';
        e.target.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', JSON.stringify({
          collectionId: e.target.dataset.collectionId,
          tabId: e.target.dataset.tabId,
          title: e.target.dataset.tabTitle,
          url: e.target.dataset.tabUrl
        }));
      }
    });

    // Handle drag end
    document.addEventListener('dragend', (e) => {
      if (e.target.classList.contains('bookmark-item') || e.target.classList.contains('tab-card')) {
        e.target.classList.remove('dragging');
        draggedElement = null;
        draggedType = null;
      }
      // Remove all drag-over classes
      document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    });

    // Handle drag over
    document.addEventListener('dragover', (e) => {
      e.preventDefault();
      const bookmarkDropZone = e.target.closest('.bookmark-grid');
      const collectionDropZone = e.target.closest('.collection-container');

      if ((bookmarkDropZone && (draggedType === 'bookmark' || draggedType === 'tab')) ||
          (collectionDropZone && draggedType === 'bookmark')) {
        e.dataTransfer.dropEffect = 'move';
      }
    });

    // Handle drag enter
    document.addEventListener('dragenter', (e) => {
      const categoryElement = e.target.closest('.bookmark-category');
      if (categoryElement && (draggedType === 'bookmark' || draggedType === 'tab')) {
        categoryElement.classList.add('drag-over');
      }

      const emptyCategory = e.target.closest('.empty-category');
      if (emptyCategory && (draggedType === 'bookmark' || draggedType === 'tab')) {
        emptyCategory.classList.add('drag-over');
      }

      const collectionElement = e.target.closest('.collection-container');
      if (collectionElement && draggedType === 'bookmark') {
        collectionElement.classList.add('drag-over');
      }
    });

    // Handle drag leave
    document.addEventListener('dragleave', (e) => {
      const categoryElement = e.target.closest('.bookmark-category');
      if (categoryElement && !categoryElement.contains(e.relatedTarget)) {
        categoryElement.classList.remove('drag-over');
      }

      const emptyCategory = e.target.closest('.empty-category');
      if (emptyCategory && !emptyCategory.contains(e.relatedTarget)) {
        emptyCategory.classList.remove('drag-over');
      }

      const collectionElement = e.target.closest('.collection-container');
      if (collectionElement && !collectionElement.contains(e.relatedTarget)) {
        collectionElement.classList.remove('drag-over');
      }
    });

    // Handle drop
    document.addEventListener('drop', (e) => {
      e.preventDefault();

      if (draggedType === 'bookmark') {
        const bookmarkDropZone = e.target.closest('.bookmark-grid');
        const categoryElement = e.target.closest('.bookmark-category');
        const collectionDropZone = e.target.closest('.collection-container');

        if (bookmarkDropZone && categoryElement) {
          // Bookmark to bookmark category
          const bookmarkId = e.dataTransfer.getData('text/plain');
          const targetCategoryId = this.getCategoryIdFromElement(categoryElement);

          if (targetCategoryId) {
            this.moveBookmarkToCategory(bookmarkId, targetCategoryId);
          }
        } else if (collectionDropZone) {
          // Bookmark to collection
          const bookmarkId = e.dataTransfer.getData('text/plain');
          const collectionId = this.getCollectionIdFromElement(collectionDropZone);

          if (collectionId) {
            this.moveBookmarkToCollection(bookmarkId, collectionId);
          }
        }
      } else if (draggedType === 'tab') {
        const dropZone = e.target.closest('.bookmark-grid');
        const categoryElement = e.target.closest('.bookmark-category');

        if (dropZone && categoryElement) {
          const tabData = JSON.parse(e.dataTransfer.getData('text/plain'));
          const targetCategoryId = this.getCategoryIdFromElement(categoryElement);

          if (targetCategoryId) {
            this.moveTabToBookmarkCategory(tabData, targetCategoryId);
          }
        }
      }

      // Clean up
      document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    });
  }

  getCategoryIdFromElement(categoryElement) {
    // Find the category ID from the delete button's data attribute
    const deleteButton = categoryElement.querySelector('[data-action="delete-category"]');
    return deleteButton ? deleteButton.dataset.collectionId : null;
  }

  getCollectionIdFromElement(collectionElement) {
    // Find the collection ID from the collection element's data attribute or actions
    const collectionAction = collectionElement.querySelector('[data-collection-id]');
    return collectionAction ? collectionAction.dataset.collectionId : null;
  }

  async moveBookmarkToCategory(bookmarkId, targetCategoryId) {
    const bookmark = this.bookmarks.find(b => b.id === bookmarkId);
    if (!bookmark || bookmark.category === targetCategoryId) return;

    const oldCategory = this.bookmarkCategories.find(c => c.id === bookmark.category);
    const newCategory = this.bookmarkCategories.find(c => c.id === targetCategoryId);

    if (!newCategory) return;

    bookmark.category = targetCategoryId;
    await this.saveBookmarks();
    this.renderBookmarks();

    this.showToast(
      `Moved "${bookmark.title}" to ${newCategory.name}`,
      'success'
    );
  }

  async moveBookmarkToCollection(bookmarkId, collectionId) {
    try {
      const bookmark = this.bookmarks.find(b => b.id === bookmarkId);
      const collection = this.collections.find(c => c.id === collectionId);

      if (!bookmark || !collection) return;

      // Create new tab from bookmark
      const newTab = {
        id: Date.now() + Math.random(),
        title: bookmark.title,
        url: bookmark.url,
        completed: false
      };

      // Add tab to collection
      collection.tabs.push(newTab);
      collection.updatedAt = new Date().toISOString();

      // Save collections
      await this.saveCollections();
      this.renderCollections();

      this.showToast(
        `Added "${bookmark.title}" to collection "${collection.name}"`,
        'success'
      );
    } catch (error) {
      console.error('Error moving bookmark to collection:', error);
      this.showToast('Error adding bookmark to collection', 'error');
    }
  }

  async showQuickBookmarksModal() {
    try {
      const { bookmarks = [], quickBookmarkIds = [] } = await chrome.storage.local.get(['bookmarks', 'quickBookmarkIds']);

      const container = document.getElementById('quickBookmarksList');
      container.innerHTML = bookmarks.map(bookmark => `
        <div class="quick-bookmark-option ${quickBookmarkIds.includes(bookmark.id) ? 'selected' : ''}"
             data-bookmark-id="${bookmark.id}">
          <input type="checkbox" ${quickBookmarkIds.includes(bookmark.id) ? 'checked' : ''}>
          <img class="quick-bookmark-favicon"
               src="https://www.google.com/s2/favicons?domain=${new URL(bookmark.url).hostname}"
               alt="" onerror="this.style.display='none'">
          <div class="quick-bookmark-info">
            <div class="quick-bookmark-name">${this.escapeHtml(bookmark.title)}</div>
            <div class="quick-bookmark-url">${this.escapeHtml(bookmark.url)}</div>
          </div>
          <div class="quick-bookmark-stats">
            ${bookmark.accessCount || 0} uses
          </div>
        </div>
      `).join('');

      // Add click handlers
      container.addEventListener('click', (e) => {
        const option = e.target.closest('.quick-bookmark-option');
        if (option) {
          const checkbox = option.querySelector('input[type="checkbox"]');
          const selectedCount = container.querySelectorAll('.quick-bookmark-option.selected').length;

          if (!option.classList.contains('selected') && selectedCount >= 3) {
            this.showToast('You can select maximum 3 bookmarks', 'warning');
            return;
          }

          checkbox.checked = !checkbox.checked;
          option.classList.toggle('selected', checkbox.checked);
        }
      });

      document.getElementById('quickBookmarksModal').style.display = 'block';
    } catch (error) {
      console.error('Error showing quick bookmarks modal:', error);
    }
  }

  hideQuickBookmarksModal() {
    document.getElementById('quickBookmarksModal').style.display = 'none';
  }

  async saveQuickBookmarks() {
    try {
      const selectedOptions = document.querySelectorAll('.quick-bookmark-option.selected');
      const quickBookmarkIds = Array.from(selectedOptions).map(option => option.dataset.bookmarkId);

      await chrome.storage.local.set({ quickBookmarkIds });
      this.hideQuickBookmarksModal();
      this.showToast('Quick bookmarks updated!', 'success');
    } catch (error) {
      console.error('Error saving quick bookmarks:', error);
      this.showToast('Error saving quick bookmarks', 'error');
    }
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

const collectionManager = new CollectionManager();