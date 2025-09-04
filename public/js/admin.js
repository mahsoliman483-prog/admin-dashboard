// ===== API BASE URL CONFIG =====
const API_BASE = window.API_BASE_URL || "http://localhost:3000/api";

// Global variables
let products = [];
let editingProductId = null;

// DOM Elements
const productsTable = document.getElementById('products-tbody');
const productModal = document.getElementById('product-modal');
const productForm = document.getElementById('product-form');
const loadingOverlay = document.getElementById('loading-overlay');
const searchInput = document.getElementById('search-input');
const categoryFilter = document.getElementById('category-filter');

// Initialize the dashboard
document.addEventListener('DOMContentLoaded', function() {
    loadProducts();
    setupEventListeners();
});

// Setup event listeners
function setupEventListeners() {
    // Search and filter
    searchInput.addEventListener('input', filterProducts);
    categoryFilter.addEventListener('change', filterProducts);
    
    // Form submission
    productForm.addEventListener('submit', handleFormSubmit);
    
    // Modal close on outside click
    productModal.addEventListener('click', function(e) {
        if (e.target === productModal) {
            closeModal();
        }
    });
}

// Show loading overlay
function showLoading() {
    loadingOverlay.style.display = 'flex';
}

// Hide loading overlay
function hideLoading() {
    loadingOverlay.style.display = 'none';
}

// Load products from API
async function loadProducts() {
    try {
        showLoading();
        const response = await fetch(`${API_BASE}/products`);
        if (!response.ok) throw new Error('Failed to load products');
        
        products = await response.json();
        renderProducts(products);
        updateStats();
    } catch (error) {
        console.error('Error loading products:', error);
        showNotification('خطأ في تحميل المنتجات', 'error');
    } finally {
        hideLoading();
    }
}

// Render products in table
function renderProducts(productsToRender) {
    if (!productsToRender.length) {
        productsTable.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 2rem; color: #7f8c8d;">
                    <i class="fas fa-box-open" style="font-size: 3rem; margin-bottom: 1rem; display: block;"></i>
                    لا توجد منتجات لعرضها
                </td>
            </tr>
        `;
        return;
    }

    productsTable.innerHTML = productsToRender.map(product => `
        <tr>
            <td>
                ${product.images && product.images.length > 0 
                    ? `<img src="${product.images[0]}" alt="${product.name}" class="product-image">`
                    : '<div class="product-image" style="background: #f0f0f0; display: flex; align-items: center; justify-content: center;"><i class="fas fa-image" style="color: #ccc;"></i></div>'
                }
            </td>
            <td><strong>${product.name}</strong></td>
            <td><span class="category-badge ${getCategoryClass(product.category)}">${product.category}</span></td>
            <td><span class="price">${product.price} ج.م</span></td>
            <td>
                <div class="colors-list">
                    ${(Array.isArray(product.colors)?product.colors:[]).map(color => `<span class="color-dot" style="background: ${getColorCode(color)}" title="${color}"></span>`).join('')}
                </div>
            </td>
            <td>${formatDate(product.created_at)}</td>
            <td>
                <div class="actions">
                    <button class="btn btn-sm btn-success" onclick="editProduct(${product.id})" title="تعديل">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="deleteProduct(${product.id})" title="حذف">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// Get category CSS class
function getCategoryClass(category) {
    const categoryMap = {
        'ساعات': 'watches',
        'سماعات': 'earbuds',
        'أساور': 'accessories'
    };
    return categoryMap[category] || 'accessories';
}

// Get color code for display
function getColorCode(colorName) {
    const colorMap = {
        'أحمر': '#e74c3c',
        'أزرق': '#3498db',
        'أخضر': '#2ecc71',
        'أصفر': '#f1c40f',
        'أسود': '#2c3e50',
        'أبيض': '#ecf0f1',
        'بني': '#8b4513',
        'ذهبي': '#f39c12',
        'فضي': '#95a5a6',
        'وردي': '#e91e63',
        'بنفسجي': '#9b59b6',
        'برتقالي': '#e67e22'
    };
    return colorMap[colorName] || '#95a5a6';
}

// Format date
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

// Update statistics
function updateStats() {
    const stats = products.reduce((acc, product) => {
        acc.total++;
        if (product.category === 'ساعات') acc.watches++;
        else if (product.category === 'سماعات') acc.earbuds++;
        else if (product.category === 'أساور') acc.accessories++;
        return acc;
    }, { total: 0, watches: 0, earbuds: 0, accessories: 0 });

    document.getElementById('total-count').textContent = stats.total;
    document.getElementById('watches-count').textContent = stats.watches;
    document.getElementById('earbuds-count').textContent = stats.earbuds;
    document.getElementById('accessories-count').textContent = stats.accessories;
}

// Filter products
function filterProducts() {
    const searchTerm = searchInput.value.toLowerCase();
    const selectedCategory = categoryFilter.value;

    const filtered = products.filter(product => {
        const matchesSearch = product.name.toLowerCase().includes(searchTerm) ||
                            product.description.toLowerCase().includes(searchTerm);
        const matchesCategory = !selectedCategory || product.category === selectedCategory;
        
        return matchesSearch && matchesCategory;
    });

    renderProducts(filtered);
}

// Show add product modal
function showAddModal() {
    editingProductId = null;
    document.getElementById('modal-title').textContent = 'إضافة منتج جديد';
    productForm.reset();
    document.getElementById('existing-images').innerHTML = '';
    productModal.style.display = 'block';
}

// Edit product
async function editProduct(id) {
    try {
        showLoading();
        const response = await fetch(`${API_BASE}/products/${id}`);
        if (!response.ok) throw new Error('Failed to load product');
        
        const product = await response.json();
        editingProductId = id;
        
        document.getElementById('modal-title').textContent = 'تعديل المنتج';
        document.getElementById('product-name').value = product.name;
        document.getElementById('product-category').value = product.category;
        document.getElementById('product-price').value = product.price;
        document.getElementById('product-description').value = product.description || '';
        document.getElementById('product-colors').value = product.colors.join(', ');
        
        // Show existing images
        const existingImagesContainer = document.getElementById('existing-images');
        existingImagesContainer.innerHTML = (Array.isArray(product.images)?product.images:[]).map((image, index) => `
            <div class="existing-image">
                <img src="${image}" alt="Product image">
                <button type="button" class="remove-image" onclick="removeExistingImage(${index})">&times;</button>
            </div>
        `).join('');
        
        productModal.style.display = 'block';
    } catch (error) {
        console.error('Error loading product:', error);
        showNotification('خطأ في تحميل بيانات المنتج', 'error');
    } finally {
        hideLoading();
    }
}

// Remove existing image
function removeExistingImage(index) {
    const existingImagesContainer = document.getElementById('existing-images');
    const imageElements = existingImagesContainer.children;
    if (imageElements[index]) {
        imageElements[index].remove();
    }
}

// Handle form submission
async function handleFormSubmit(e) {
    e.preventDefault();
    
    try {
        showLoading();
        const formData = new FormData(productForm);
        
        // Add existing images if editing
        if (editingProductId) {
            const existingImages = Array.from(document.querySelectorAll('#existing-images img'))
                .map(img => img.src.replace(window.location.origin, ''));
            formData.append('existingImages', JSON.stringify(existingImages));
        }
        
        const url = editingProductId ? `${API_BASE}/products/${editingProductId}` : `${API_BASE}/products`;
        const method = editingProductId ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            body: formData
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to save product');
        }
        
        const result = await response.json();
        showNotification(editingProductId ? 'تم تحديث المنتج بنجاح' : 'تم إضافة المنتج بنجاح', 'success');
        
        closeModal();
        loadProducts();
    } catch (error) {
        console.error('Error saving product:', error);
        showNotification(error.message || 'خطأ في حفظ المنتج', 'error');
    } finally {
        hideLoading();
    }
}

// Delete product
async function deleteProduct(id) {
    if (!confirm('هل أنت متأكد من حذف هذا المنتج؟')) {
        return;
    }
    
    try {
        showLoading();
        const response = await fetch(`${API_BASE}/products/${id}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) throw new Error('Failed to delete product');
        
        showNotification('تم حذف المنتج بنجاح', 'success');
        loadProducts();
    } catch (error) {
        console.error('Error deleting product:', error);
        showNotification('خطأ في حذف المنتج', 'error');
    } finally {
        hideLoading();
    }
}

// Close modal
function closeModal() {
    productModal.style.display = 'none';
    editingProductId = null;
    productForm.reset();
}

// Show notification
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
    `;
    
    // Add notification styles if not already added
    if (!document.querySelector('#notification-styles')) {
        const styles = document.createElement('style');
        styles.id = 'notification-styles';
        styles.textContent = `
            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 1rem 1.5rem;
                border-radius: 8px;
                color: white;
                font-weight: 600;
                z-index: 3000;
                animation: slideIn 0.3s ease-out;
                max-width: 400px;
            }
            .notification-success { background: linear-gradient(135deg, #27ae60, #229954); }
            .notification-error { background: linear-gradient(135deg, #e74c3c, #c0392b); }
            .notification-info { background: linear-gradient(135deg, #3498db, #2980b9); }
            .notification-content {
                display: flex;
                align-items: center;
                gap: 0.5rem;
            }
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `;
        document.head.appendChild(styles);
    }
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideIn 0.3s ease-out reverse';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

