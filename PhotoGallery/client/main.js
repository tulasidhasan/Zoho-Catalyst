class PhotoGallery {
    constructor() {
        this.images = [];
        this.apiBase = '/server/photo_gallery_function';
        this.apiEndpoint = `${this.apiBase}/api/upload`;
        this.imagesEndpoint = `${this.apiBase}/api/images`;
        
        this.initializeElements();
        this.setupEventListeners();
        this.loadExistingImages();
    }

    initializeElements() {
        this.dropZone = document.getElementById('dropZone');
        this.fileInput = document.getElementById('fileInput');
        this.uploadProgress = document.getElementById('uploadProgress');
        this.progressFill = document.getElementById('progressFill');
        this.progressText = document.getElementById('progressText');
        this.galleryGrid = document.getElementById('galleryGrid');
        this.emptyState = document.getElementById('emptyState');
        this.imageCount = document.getElementById('imageCount');
        this.imageModal = document.getElementById('imageModal');
        this.modalImage = document.getElementById('modalImage');
        this.modalClose = document.getElementById('modalClose');
        this.modalBackdrop = document.getElementById('modalBackdrop');
    }

    setupEventListeners() {
        // Drop zone events
        this.dropZone.addEventListener('click', () => this.fileInput.click());
        this.dropZone.addEventListener('dragover', this.handleDragOver.bind(this));
        this.dropZone.addEventListener('dragleave', this.handleDragLeave.bind(this));
        this.dropZone.addEventListener('drop', this.handleDrop.bind(this));

        // File input change
        this.fileInput.addEventListener('change', (e) => this.handleFiles(e.target.files));

        // Modal events
        this.modalClose.addEventListener('click', this.closeModal.bind(this));
        this.modalBackdrop.addEventListener('click', this.closeModal.bind(this));
        
        // Keyboard events
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.closeModal();
        });

        // Browse link click
        document.querySelector('.browse-link').addEventListener('click', (e) => {
            e.stopPropagation();
            this.fileInput.click();
        });
    }

    handleDragOver(e) {
        e.preventDefault();
        this.dropZone.classList.add('drag-over');
    }

    handleDragLeave(e) {
        e.preventDefault();
        if (!this.dropZone.contains(e.relatedTarget)) {
            this.dropZone.classList.remove('drag-over');
        }
    }

    handleDrop(e) {
        e.preventDefault();
        this.dropZone.classList.remove('drag-over');
        const files = Array.from(e.dataTransfer.files).filter(file => file.type.startsWith('image/'));
        if (files.length > 0) {
            this.handleFiles(files);
        }
    }

    async handleFiles(files) {
        const validFiles = Array.from(files).filter(file => {
            if (!file.type.startsWith('image/')) {
                this.showMessage('Only image files are allowed', 'error');
                return false;
            }
            if (file.size > 10 * 1024 * 1024) { // 10MB limit
                this.showMessage('File size must be less than 10MB', 'error');
                return false;
            }
            return true;
        });

        if (validFiles.length === 0) return;

        for (const file of validFiles) {
            await this.uploadFile(file);
        }
    }

    async uploadFile(file) {
        // Create a temporary gallery item with loading state
        const tempId = Date.now() + Math.random();
        const tempItem = this.createGalleryItem({
            id: tempId,
            url: URL.createObjectURL(file),
            loading: true
        });

        this.showProgress(true);
        this.updateProgress(0, 'Preparing upload...');

        try {
            const formData = new FormData();
            formData.append('image', file);

            // Simulate upload progress
            let progress = 0;
            const progressInterval = setInterval(() => {
                progress += Math.random() * 20;
                if (progress < 90) {
                    this.updateProgress(progress, 'Uploading...');
                }
            }, 100);

            const response = await fetch(this.apiEndpoint, {
                method: 'POST',
                body: formData
            });

            clearInterval(progressInterval);

            if (!response.ok) {
                throw new Error(`Upload failed: ${response.statusText}`);
            }

            const result = await response.json();
            
            // Update progress to completion
            this.updateProgress(100, 'Upload complete!');
            
            // Remove the temporary item
            tempItem.remove();
            
            // Add the real image with signed URL
            const imageData = {
                id: result.id || Date.now(),
                url: result.signedUrl || result.url,
                originalUrl: result.originalUrl,
                filename: file.name,
                uploadedAt: new Date().toISOString()
            };

            this.images.unshift(imageData);
            this.addImageToGallery(imageData);
            this.updateImageCount();
            this.showMessage('Image uploaded successfully!', 'success');

        } catch (error) {
            console.error('Upload error:', error);
            tempItem.remove();
            this.showMessage(`Upload failed: ${error.message}`, 'error');
        } finally {
            setTimeout(() => {
                this.showProgress(false);
            }, 1000);
        }
    }

    createGalleryItem(imageData) {
        const item = document.createElement('div');
        item.className = 'gallery-item fade-in';
        item.dataset.id = imageData.id;

        if (imageData.loading) {
            item.classList.add('loading');
            item.innerHTML = `
                <div class="loading-spinner"></div>
            `;
        } else {
            item.innerHTML = `
                <img class="gallery-image" src="${imageData.url}" alt="${imageData.filename || 'Gallery image'}" loading="lazy">
                <div class="gallery-item-overlay">
                    <div class="overlay-icon">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M15 3h4a2 2 0 0 1 2 2v4M9 21H5a2 2 0 0 1-2-2v-4M16 8l-4 4-4-4"/>
                        </svg>
                    </div>
                </div>
            `;

            item.addEventListener('click', () => this.openModal(imageData.url));
        }

        // Hide the empty state message when adding the first image
        if (this.emptyState) {
            this.emptyState.style.display = 'none';
        }
        // Insert at the beginning of the gallery
        this.galleryGrid.insertBefore(item, this.galleryGrid.firstChild);

        return item;
    }

    addImageToGallery(imageData) {
        this.createGalleryItem(imageData);
    }

    updateImageCount() {
        const count = this.images.length;
        this.imageCount.textContent = `${count} image${count !== 1 ? 's' : ''}`;
    }

    showProgress(show) {
        this.uploadProgress.style.display = show ? 'block' : 'none';
    }

    updateProgress(percent, text) {
        this.progressFill.style.width = `${percent}%`;
        this.progressText.textContent = text;
    }

    openModal(imageUrl) {
        this.modalImage.src = imageUrl;
        this.imageModal.classList.add('show');
        document.body.style.overflow = 'hidden';
    }

    closeModal() {
        this.imageModal.classList.remove('show');
        document.body.style.overflow = '';
        // Clear the image src after animation completes
        setTimeout(() => {
            if (!this.imageModal.classList.contains('show')) {
                this.modalImage.src = '';
            }
        }, 300);
    }

    showMessage(message, type = 'info') {
        // Remove existing messages
        const existingMessages = document.querySelectorAll('.error-message, .success-message');
        existingMessages.forEach(msg => msg.remove());

        const messageEl = document.createElement('div');
        messageEl.className = type === 'error' ? 'error-message' : 'success-message';
        messageEl.textContent = message;

        this.uploadProgress.parentNode.insertBefore(messageEl, this.uploadProgress.nextSibling);

        // Auto-remove success messages
        if (type === 'success') {
            setTimeout(() => {
                if (messageEl.parentNode) {
                    messageEl.remove();
                }
            }, 3000);
        }
    }

    async loadExistingImages() {
        // Load existing images from the backend
        try {
            const response = await fetch(this.imagesEndpoint);
            if (response.ok) {
                const images = await response.json();
                this.images = images;
                images.forEach(image => this.addImageToGallery(image));
                this.updateImageCount();
            }
            
            // Show or hide the empty state based on whether images exist
            if (this.images.length === 0) {
                this.emptyState.style.display = 'flex';
            } else {
                this.emptyState.style.display = 'none';
            }
            this.updateImageCount();
        } catch (error) {
            console.error('Error loading existing images:', error);
            this.emptyState.style.display = 'flex';
        }
    }
}

// Initialize the photo gallery when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new PhotoGallery();
});

// Add some sample functionality for demonstration
// You can remove this in production
window.addEventListener('load', () => {
    // Add a subtle loading animation to the page
    document.body.style.opacity = '0';
    document.body.style.transition = 'opacity 0.5s ease-in-out';
    
    setTimeout(() => {
        document.body.style.opacity = '1';
    }, 100);
});
