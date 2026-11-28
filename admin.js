const ADMIN_PASSWORD = "1981";
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzo9cyGF9knLJ71hpKRcGY9XRmBijDbxY7ZuiQZGhNLaNnBaUvj-_cH-gCKdhXClbxzCA/exec";
const CLOUDINARY_CLOUD_NAME = "fkdgtpw9";
const CLOUDINARY_UPLOAD_PRESET = "store_images";

let verifiedPassword = "";
let availableSizes = ["160x220", "200x280"];
let sheetProducts = [];
let sheetOrders = [];
let pendingDeleteProduct = null;

function switchAdminTab(tabName) {
  const map = {
    product: { btn: "tabBtnProduct", pane: "tabPaneProduct" },
    orders: { btn: "tabBtnOrders", pane: "tabPaneOrders" },
    settings: { btn: "tabBtnSettings", pane: "tabPaneSettings" }
  };

  Object.values(map).forEach(({ btn, pane }) => {
    document.getElementById(btn)?.classList.remove("active");
    document.getElementById(pane)?.classList.remove("active");
  });

  const selected = map[tabName] || map.product;
  document.getElementById(selected.btn)?.classList.add("active");
  document.getElementById(selected.pane)?.classList.add("active");
}

function showQuickMsg(elId, type, text) {
  const el = document.getElementById(elId);
  el.className = `quick-msg ${type}`;
  el.textContent = text;
  el.style.display = 'block';
}

function showManageStatus(type, text) {
  const el = document.getElementById('manageStatusMsg');
  el.className = `status-msg ${type}`;
  el.textContent = text;
  el.style.display = 'block';
}

function showOrdersStatus(type, text) {
  const el = document.getElementById('ordersStatusMsg');
  if (!el) return;
  el.className = `status-msg ${type}`;
  el.textContent = text;
  el.style.display = 'block';
}

function appendCategoryOption(catName, selectIt = true) {
  const categorySelect = document.getElementById('prodCategory');
  const clean = String(catName || "").trim();
  if (!clean) return;

  [...categorySelect.options].forEach(opt => {
    if (opt.value === "" && opt.textContent.includes("لا توجد")) {
      opt.remove();
    }
  });

  const exists = [...categorySelect.options].some(opt => opt.value === clean);
  if (!exists) {
    const opt = document.createElement('option');
    opt.value = clean;
    opt.textContent = clean;
    categorySelect.appendChild(opt);
  }
  if (selectIt) {
    categorySelect.value = clean;
  }
}

async function addNewCategory() {
  const input = document.getElementById('newCategoryInput');
  const btn = document.getElementById('addCatBtn');
  const catName = input.value.trim();

  if (!catName) {
    showQuickMsg('catStatusMsg', 'error', '❌ اكتب اسم القسم أولاً.');
    input.focus();
    return;
  }

  btn.disabled = true;
  showQuickMsg('catStatusMsg', 'loading', '⏳ جاري إضافة القسم للشيت...');

  try {
    const res = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: "add_category",
        password: verifiedPassword || ADMIN_PASSWORD,
        category: catName
      })
    });
    const data = await res.json();

    if (data.status === "success") {
      const addedCat = data.category || catName;
      appendCategoryOption(addedCat, true);
      input.value = '';
      showQuickMsg('catStatusMsg', 'success', '✅ ' + (data.message || 'تم إضافة القسم بنجاح!'));
    } else {
      showQuickMsg('catStatusMsg', 'error', '❌ ' + (data.message || 'تعذر إضافة القسم.'));
    }
  } catch (err) {
    showQuickMsg('catStatusMsg', 'error', '❌ تعذر الاتصال بالسيرفر.');
  } finally {
    btn.disabled = false;
  }
}

async function addNewSize() {
  const input = document.getElementById('newSizeInput');
  const btn = document.getElementById('addSizeBtn');
  const sizeVal = input.value.trim();

  if (!sizeVal) {
    showQuickMsg('sizeStatusMsg', 'error', '❌ اكتب المقاس أولاً.');
    input.focus();
    return;
  }

  btn.disabled = true;
  showQuickMsg('sizeStatusMsg', 'loading', '⏳ جاري إضافة المقاس للشيت...');

  try {
    const res = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: "add_size",
        password: verifiedPassword || ADMIN_PASSWORD,
        size: sizeVal
      })
    });
    const data = await res.json();

    if (data.status === "success") {
      const addedSize = data.size || sizeVal;
      if (!availableSizes.includes(addedSize)) {
        availableSizes.push(addedSize);
      }
      refreshSizeDropdowns(addedSize);
      input.value = '';
      showQuickMsg('sizeStatusMsg', 'success', '✅ ' + (data.message || 'تم إضافة المقاس بنجاح!'));
    } else {
      showQuickMsg('sizeStatusMsg', 'error', '❌ ' + (data.message || 'تعذر إضافة المقاس.'));
    }
  } catch (err) {
    showQuickMsg('sizeStatusMsg', 'error', '❌ تعذر الاتصال بالسيرفر.');
  } finally {
    btn.disabled = false;
  }
}

function buildSizeOptions(selectedValue = "") {
  let html = '<option value="" disabled ' + (!selectedValue ? 'selected' : '') + '>اختر المقاس...</option>';
  availableSizes.forEach(sz => {
    const sel = sz === selectedValue ? 'selected' : '';
    html += `<option value="${sz}" ${sel}>${sz}</option>`;
  });
  if (selectedValue && !availableSizes.includes(selectedValue)) {
    html += `<option value="${selectedValue}" selected>${selectedValue}</option>`;
  }
  return html;
}

function addSizeRow(sizeVal = "", priceVal = "", discountVal = "") {
  const container = document.getElementById('sizeRowsContainer');
  const row = document.createElement('div');
  row.className = 'variant-row';
  row.innerHTML = `
    <div>
      <label style="font-size:0.85rem;">المقاس</label>
      <select class="row-size" required>
        ${buildSizeOptions(sizeVal)}
      </select>
    </div>
    <div>
      <label style="font-size:0.85rem;">السعر (ج.م)</label>
      <input type="number" class="row-price" required min="1" placeholder="مثال: 780" value="${priceVal}" />
    </div>
    <div>
      <label style="font-size:0.85rem;">سعر الخصم (اختياري)</label>
      <input type="number" class="row-discount" min="0" placeholder="مثال: 690" value="${discountVal}" />
    </div>
    <div>
      <button type="button" class="btn-remove" onclick="removeSizeRow(this)" title="حذف المقاس">✕</button>
    </div>
  `;
  container.appendChild(row);
  updateRemoveButtons();
}

function removeSizeRow(btn) {
  const rows = document.querySelectorAll('#sizeRowsContainer .variant-row');
  if (rows.length <= 1) return;
  btn.closest('.variant-row').remove();
  updateRemoveButtons();
}

function updateRemoveButtons() {
  const rows = document.querySelectorAll('#sizeRowsContainer .variant-row');
  rows.forEach((r) => {
    const remBtn = r.querySelector('.btn-remove');
    if (remBtn) remBtn.style.display = rows.length > 1 ? 'inline-block' : 'none';
  });
}

function refreshSizeDropdowns(selectNewSize = "") {
  const selects = [...document.querySelectorAll('#sizeRowsContainer .row-size')];
  selects.forEach((sel, idx) => {
    const current = sel.value || (idx === selects.length - 1 ? selectNewSize : "");
    sel.innerHTML = buildSizeOptions(current);
  });
}

function splitCsvField(val) {
  if (Array.isArray(val)) return val.map(v => String(v).trim()).filter(Boolean);
  if (!val) return [];
  return String(val).split(',').map(v => v.trim());
}

function startEditProduct(prodId) {
  const prod = sheetProducts.find(p => String(p.id) === String(prodId));
  if (!prod) return;

  switchAdminTab('product');

  document.getElementById('editMode').value = "true";
  document.getElementById('originalProdId').value = prod.id || "";
  document.getElementById('formCardTitle').textContent = `✏️ تعديل الصنف: ${prod.name || prod.id}`;
  document.getElementById('saveBtn').textContent = "حفظ التعديلات على المنتج";
  document.getElementById('cancelEditBtn').style.display = "block";

  document.getElementById('prodId').value = prod.id || "";
  if (prod.category) appendCategoryOption(prod.category, true);
  document.getElementById('prodName').value = prod.name || "";
  document.getElementById('prodStock').value = prod.stock ?? 0;

  const activeStr = String(prod.active ?? "TRUE").toUpperCase() === "FALSE" ? "FALSE" : "TRUE";
  document.getElementById('prodActive').value = activeStr;

  const imgVal = prod.image_url || prod.image || "";
  document.getElementById('prodImageUrl').value = imgVal;
  const preview = document.getElementById('imgPreview');
  if (imgVal) {
    preview.src = imgVal;
    preview.style.display = "block";
  } else {
    preview.style.display = "none";
  }

  document.getElementById('prodDesc').value = prod.description || "";

  const sizes = splitCsvField(prod.raw_sizes || prod.sizes);
  const prices = splitCsvField(prod.raw_prices || prod.prices);
  const discounts = splitCsvField(prod.raw_discount_prices || prod.discount_prices);

  const container = document.getElementById('sizeRowsContainer');
  container.innerHTML = "";

  const rowCount = Math.max(sizes.length, prices.length, 1);
  for (let i = 0; i < rowCount; i++) {
    addSizeRow(sizes[i] || "", prices[i] || "", discounts[i] || "");
  }

  document.getElementById('productFormCard').scrollIntoView({ behavior: "smooth" });
}

function resetFormToAddMode() {
  document.getElementById('editMode').value = "false";
  document.getElementById('originalProdId').value = "";
  document.getElementById('formCardTitle').textContent = "➕ إضافة منتج جديد";
  document.getElementById('saveBtn').textContent = "حفظ ونشر المنتج في المتجر";
  document.getElementById('cancelEditBtn').style.display = "none";

  document.getElementById('productForm').reset();
  document.getElementById('sizeRowsContainer').innerHTML = "";
  addSizeRow();
  document.getElementById('imgPreview').style.display = "none";
  document.getElementById('uploadStatus').style.display = "none";
  document.getElementById('prodImageUrl').value = "";
}

function openDeleteModal(prodId, prodName) {
  pendingDeleteProduct = { id: prodId, name: prodName };
  document.getElementById('deleteTargetLabel').textContent = `${prodName || 'بدون اسم'} (${prodId})`;
  document.getElementById('deleteConfirmModal').classList.add('open');
}

function closeDeleteModal() {
  pendingDeleteProduct = null;
  document.getElementById('deleteConfirmModal').classList.remove('open');
}

function closeDeleteModalOnBackdrop(event) {
  if (event.target === event.currentTarget) {
    closeDeleteModal();
  }
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.getElementById('deleteConfirmModal').classList.contains('open')) {
    closeDeleteModal();
  }
});

async function executeConfirmedDelete() {
  if (!pendingDeleteProduct) return;
  const { id: prodId } = pendingDeleteProduct;
  const confirmBtn = document.getElementById('confirmDeleteActionBtn');

  confirmBtn.disabled = true;
  confirmBtn.textContent = "جاري الحذف...";
  closeDeleteModal();
  showManageStatus('loading', `⏳ جاري حذف الصنف (${prodId})...`);

  try {
    const res = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: "delete_product",
        password: verifiedPassword || ADMIN_PASSWORD,
        id: prodId
      })
    });
    const result = await res.json();

    if (result.status === "success") {
      showManageStatus('success', '✅ ' + (result.message || 'تم حذف الصنف بنجاح.'));
      if (document.getElementById('editMode').value === "true" && document.getElementById('originalProdId').value === String(prodId)) {
        resetFormToAddMode();
      }
      await loadSheetData();
    } else {
      showManageStatus('error', '❌ ' + (result.message || 'تعذر حذف الصنف.'));
    }
  } catch (err) {
    showManageStatus('error', '❌ تعذر الاتصال بالسيرفر أثناء الحذف.');
  } finally {
    confirmBtn.disabled = false;
    confirmBtn.textContent = "نعم، احذف الصنف";
  }
}

function renderManageProducts() {
  const listEl = document.getElementById('productsManageList');
  const query = (document.getElementById('manageSearchInput').value || "").trim().toLowerCase();

  const filtered = sheetProducts.filter(p => {
    if (!query) return true;
    const name = String(p.name || "").toLowerCase();
    const id = String(p.id || "").toLowerCase();
    const cat = String(p.category || "").toLowerCase();
    return name.includes(query) || id.includes(query) || cat.includes(query);
  });

  if (filtered.length === 0) {
    listEl.innerHTML = '<div class="hint">لا توجد منتجات مطابقة للبحث.</div>';
    return;
  }

  listEl.innerHTML = filtered.map(prod => {
    const safeId = String(prod.id || "").replace(/'/g, "\\'");
    const safeName = String(prod.name || "").replace(/'/g, "\\'");
    const imgSrc = prod.image_url || prod.image || "";
    const pricesText = prod.raw_prices || (Array.isArray(prod.prices) ? prod.prices.join(', ') : "");
    const sizesText = prod.raw_sizes || (Array.isArray(prod.sizes) ? prod.sizes.join(', ') : "");
    const statusText = String(prod.active ?? "TRUE").toUpperCase() === "FALSE" ? "مخفي" : "مفعل";

    return `
      <div class="manage-item">
        <div class="manage-item-info">
          <img src="${imgSrc}" alt="${prod.name || ''}" class="manage-thumb" onerror="this.style.display='none'" />
          <div>
            <div class="manage-title">
              <span class="manage-id-tag">${prod.id || '-'}</span>
              ${prod.name || 'بدون اسم'}
            </div>
            <div class="manage-meta">
              القسم: ${prod.category || '-'} | الحالة: ${statusText} | المخزون: ${prod.stock ?? 0}
              ${sizesText ? `<br>المقاسات: ${sizesText}` : ""}
              ${pricesText ? ` • الأسعار: ${pricesText}` : ""}
            </div>
          </div>
        </div>
        <div class="manage-actions">
          <button type="button" class="btn-edit-item" onclick="startEditProduct('${safeId}')">✏️ تعديل</button>
          <button type="button" class="btn-delete-item" onclick="openDeleteModal('${safeId}', '${safeName}')">🗑️ حذف</button>
        </div>
      </div>
    `;
  }).join('');
}

async function loadSheetData() {
  const categorySelect = document.getElementById('prodCategory');
  const prevCategory = categorySelect.value;

  try {
    const response = await fetch(GOOGLE_SCRIPT_URL);
    const data = await response.json();

    if (data.status === "success") {
      const listSource = Array.isArray(data.admin_products)
        ? data.admin_products
        : (Array.isArray(data.products) ? data.products : []);

      sheetProducts = listSource;
      renderManageProducts();

      let cats = [];
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        cats = data.categories;
      } else if (listSource.length > 0) {
        cats = [...new Set(listSource.map(p => p.category).filter(Boolean))];
      }

      if (cats.length > 0) {
        categorySelect.innerHTML = '<option value="" disabled selected>اختر القسم المناسب...</option>';
        cats.forEach(cat => {
          const opt = document.createElement('option');
          opt.value = cat;
          opt.textContent = cat;
          categorySelect.appendChild(opt);
        });
        if (prevCategory && [...categorySelect.options].some(o => o.value === prevCategory)) {
          categorySelect.value = prevCategory;
        }
      } else {
        categorySelect.innerHTML = '<option value="" disabled selected>لا توجد أقسام متاحة حالياً</option>';
      }

      if (Array.isArray(data.sizes) && data.sizes.length > 0) {
        availableSizes = [...new Set(data.sizes.map(s => String(s).trim()).filter(Boolean))];
        refreshSizeDropdowns();
      }
    } else {
      categorySelect.innerHTML = '<option value="" disabled selected>لا توجد أقسام متاحة حالياً</option>';
    }
  } catch (err) {
    console.error("خطأ في جلب البيانات:", err);
    categorySelect.innerHTML = '<option value="" disabled selected>خطأ في تحميل الأقسام</option>';
    document.getElementById('productsManageList').innerHTML = '<div class="hint">تعذر تحميل قائمة المنتجات.</div>';
  }
}

async function loadOrders() {
  const container = document.getElementById('ordersManageList');
  if (!container) return;
  container.innerHTML = '<div class="hint">جاري تحميل الطلبات...</div>';
  try {
    const url = `${GOOGLE_SCRIPT_URL}?page=orders&password=${encodeURIComponent(verifiedPassword || ADMIN_PASSWORD)}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.status === "success") {
      sheetOrders = data.orders || [];
      renderOrders();
    } else {
      container.innerHTML = `<div class="hint">${data.message || 'تعذر تحميل الطلبات.'}</div>`;
    }
  } catch (err) {
    console.error(err);
    container.innerHTML = '<div class="hint">تعذر الاتصال لجلب الطلبات.</div>';
  }
}

function renderOrders() {
  const container = document.getElementById('ordersManageList');
  if (!container) return;
  if (!sheetOrders.length) {
    container.innerHTML = '<div class="hint">لا توجد طلبات مسجلة حتى الآن.</div>';
    return;
  }

  const statuses = ["جديد", "قيد التجهيز", "تم الشحن", "مكتمل", "ملغي"];

  container.innerHTML = sheetOrders.map(ord => {
    const optionsHtml = statuses.map(st =>
      `<option value="${st}" ${ord.status === st ? 'selected' : ''}>${st}</option>`
    ).join("");

    return `
      <div class="order-card">
        <div class="order-top">
          <div>
            <span class="order-id-badge">${ord.order_id}</span>
            <strong style="margin-right:8px;">${ord.customer_name}</strong>
            <span class="manage-meta" style="display:inline; margin-right:8px;">(${ord.phone})</span>
          </div>
          <div style="font-weight:800; color:var(--primary);">${ord.total} ج.م — ${ord.payment_method}</div>
        </div>
        <div class="manage-meta">📍 العنوان: ${ord.address || '-'} | 🕒 ${ord.date || ''}</div>
        <div class="order-items-pre">${ord.items || '-'}</div>
        <div class="order-controls">
          <label style="margin:0; font-size:0.86rem;">حالة الطلب:</label>
          <select id="order-status-${ord.order_id}">
            ${optionsHtml}
          </select>
          <button type="button" class="btn-edit-item" onclick="updateOrderStatus('${ord.order_id}')">حفظ الحالة</button>
        </div>
      </div>
    `;
  }).join("");
}

async function updateOrderStatus(orderId) {
  const sel = document.getElementById(`order-status-${orderId}`);
  if (!sel) return;
  const newStatus = sel.value;

  showOrdersStatus('loading', `⏳ جاري تحديث حالة الطلب (${orderId})...`);
  try {
    const res = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: "update_order_status",
        password: verifiedPassword || ADMIN_PASSWORD,
        order_id: orderId,
        status: newStatus
      })
    });
    const data = await res.json();
    if (data.status === "success") {
      showOrdersStatus('success', '✅ ' + (data.message || 'تم تحديث حالة الطلب.'));
      await loadOrders();
      if (data.stock_restored) {
        await loadSheetData();
      }
    } else {
      showOrdersStatus('error', '❌ ' + (data.message || 'تعذر تحديث الحالة.'));
    }
  } catch (err) {
    showOrdersStatus('error', '❌ خطأ في الاتصال بالسيرفر.');
  }
}

function checkLogin() {
  const pass = document.getElementById('adminPass').value.trim();
  const errEl = document.getElementById('loginError');
  if (pass === ADMIN_PASSWORD) {
    verifiedPassword = pass;
    errEl.style.display = 'none';
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('adminPanel').style.display = 'block';
    switchAdminTab('product');
    if (document.querySelectorAll('#sizeRowsContainer .variant-row').length === 0) {
      addSizeRow();
    }
    loadSheetData();
    loadOrders();
  } else {
    errEl.style.display = 'block';
  }
}

async function handleImageUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const statusDiv = document.getElementById('uploadStatus');
  const saveBtn = document.getElementById('saveBtn');
  const preview = document.getElementById('imgPreview');

  preview.src = URL.createObjectURL(file);
  preview.style.display = 'block';

  statusDiv.className = 'status-msg loading';
  statusDiv.textContent = '⏳ جاري رفع الصورة على السيرفر...';
  statusDiv.style.display = 'block';
  saveBtn.disabled = true;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();

    if (data.secure_url) {
      document.getElementById('prodImageUrl').value = data.secure_url;
      statusDiv.className = 'status-msg success';
      statusDiv.textContent = '✅ تم رفع الصورة بنجاح!';
      saveBtn.disabled = false;
    } else {
      throw new Error(data.error?.message || 'فشل الرفع');
    }
  } catch (error) {
    statusDiv.className = 'status-msg error';
    statusDiv.textContent = '❌ حدث خطأ أثناء رفع الصورة. تأكد من بيانات Cloudinary.';
    saveBtn.disabled = false;
  }
}

async function saveProduct(event) {
  event.preventDefault();
  const imageUrl = document.getElementById('prodImageUrl').value;
  if (!imageUrl) {
    alert('يرجى اختيار صورة والانتظار حتى يكتمل رفعها أولاً.');
    return;
  }

  const rows = [...document.querySelectorAll('#sizeRowsContainer .variant-row')];
  const sizesArr = [];
  const pricesArr = [];
  const discountsArr = [];

  for (const row of rows) {
    const sz = row.querySelector('.row-size').value.trim();
    const pr = row.querySelector('.row-price').value.trim();
    const disc = row.querySelector('.row-discount').value.trim();
    if (!sz || !pr) {
      alert('يرجى اختيار المقاس وإدخال السعر لكل صف.');
      return;
    }
    sizesArr.push(sz);
    pricesArr.push(pr);
    discountsArr.push(disc);
  }

  const hasAnyDiscount = discountsArr.some(d => d !== "");
  const isEdit = document.getElementById('editMode').value === "true";
  const originalId = document.getElementById('originalProdId').value.trim();
  const newId = document.getElementById('prodId').value.trim();

  const saveBtn = document.getElementById('saveBtn');
  const formStatus = document.getElementById('formStatus');

  saveBtn.disabled = true;
  formStatus.className = 'status-msg loading';
  formStatus.textContent = isEdit
    ? '⏳ جاري حفظ التعديلات على المنتج...'
    : '⏳ جاري حفظ المنتج في قاعدة البيانات...';
  formStatus.style.display = 'block';

  const payload = {
    action: isEdit ? "update_product" : "add_product",
    password: verifiedPassword || ADMIN_PASSWORD,
    id: newId,
    original_id: isEdit ? originalId : "",
    name: document.getElementById('prodName').value.trim(),
    category: document.getElementById('prodCategory').value,
    sizes: sizesArr.join(', '),
    prices: pricesArr.join(', '),
    discount_prices: hasAnyDiscount ? discountsArr.join(', ') : '',
    stock: Number(document.getElementById('prodStock').value) || 0,
    active: document.getElementById('prodActive').value,
    image_url: imageUrl,
    description: document.getElementById('prodDesc').value.trim()
  };

  try {
    const res = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const result = await res.json();

    if (result.status === "success") {
      formStatus.className = 'status-msg success';
      formStatus.textContent = '🎉 ' + (result.message || (isEdit ? 'تم تعديل المنتج بنجاح!' : 'تم إضافة المنتج بنجاح! سيظهر في المتجر فوراً.'));
      resetFormToAddMode();
      await loadSheetData();
    } else {
      formStatus.className = 'status-msg error';
      formStatus.textContent = '❌ ' + (result.message || 'تعذر حفظ المنتج.');
    }
  } catch (err) {
    formStatus.className = 'status-msg error';
    formStatus.textContent = '❌ تعذر الاتصال بالسيرفر، حاول مرة أخرى.';
  } finally {
    saveBtn.disabled = false;
  }
}