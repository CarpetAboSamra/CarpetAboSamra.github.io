const ADMIN_PASSWORD = "1981";
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzo9cyGF9knLJ71hpKRcGY9XRmBijDbxY7ZuiQZGhNLaNnBaUvj-_cH-gCKdhXClbxzCA/exec";
const CLOUDINARY_CLOUD_NAME = "fkdgtpw9";
const CLOUDINARY_UPLOAD_PRESET = "store_images";

let verifiedPassword = "";
let availableCategories = [];
let availableSizes = ["160x220", "200x280"];
let storeSettingsObj = {};
let sheetProducts = [];
let sheetOrders = [];
let pendingDeleteProduct = null;
let pendingItemEdit = null;

window.checkLogin = function () {
  const passInput = document.getElementById('adminPass');
  const errEl = document.getElementById('loginError');
  const loginScreen = document.getElementById('loginScreen');
  const adminPanel = document.getElementById('adminPanel');

  const rawVal = passInput ? passInput.value.trim() : "";
  const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
  const pass = rawVal.replace(/[٠-٩]/g, d => String(arabicDigits.indexOf(d)));

  if (pass === ADMIN_PASSWORD) {
    verifiedPassword = pass;
    if (errEl) errEl.style.display = 'none';
    if (loginScreen) loginScreen.style.display = 'none';
    if (adminPanel) adminPanel.style.display = 'block';

    try { switchAdminTab('product'); } catch (e) {}
    try {
      if (document.querySelectorAll('#sizeRowsContainer .variant-row').length === 0) {
        addSizeRow();
      }
    } catch (e) {}
    try { loadSheetData(); } catch (e) {}
    try { loadOrders(); } catch (e) {}
  } else if (errEl) {
    errEl.style.display = 'block';
  }
};

function escapeJsArg(str) {
  return String(str || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function switchAdminTab(tabName) {
  const map = {
    product: { btn: "tabBtnProduct", pane: "tabPaneProduct" },
    orders: { btn: "tabBtnOrders", pane: "tabPaneOrders" },
    settings: { btn: "tabBtnSettings", pane: "tabPaneSettings" },
    store_settings: { btn: "tabBtnStoreSettings", pane: "tabPaneStoreSettings" }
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
  if (!el) return;
  el.className = `quick-msg ${type}`;
  el.textContent = text;
  el.style.display = 'block';
}

function showManageStatus(type, text) {
  const el = document.getElementById('manageStatusMsg');
  if (!el) return;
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

function showStoreSettingsStatus(type, text) {
  const el = document.getElementById('storeSettingsStatusMsg');
  if (!el) return;
  el.className = `status-msg ${type}`;
  el.textContent = text;
  el.style.display = 'block';
}

function openItemEditModal({ type, oldValue, title, subtitle, placeholder }) {
  pendingItemEdit = { type, oldValue };
  document.getElementById('itemEditModalTitle').textContent = title || 'تعديل العنصر';
  document.getElementById('itemEditModalSub').textContent = subtitle || `القيمة الحالية: ${oldValue}`;
  const input = document.getElementById('itemEditModalInput');
  input.placeholder = placeholder || '';
  input.value = oldValue || '';
  document.getElementById('itemEditModal').classList.add('open');
  setTimeout(() => {
    input.focus();
    input.select();
  }, 40);
}

function closeItemEditModal() {
  pendingItemEdit = null;
  document.getElementById('itemEditModal').classList.remove('open');
}

function closeItemEditModalOnBackdrop(event) {
  if (event.target === event.currentTarget) {
    closeItemEditModal();
  }
}

async function confirmItemEditModal() {
  if (!pendingItemEdit) return;
  const { type, oldValue } = pendingItemEdit;
  const input = document.getElementById('itemEditModalInput');
  const trimmed = (input.value || '').trim();

  if (!trimmed || trimmed === oldValue) {
    closeItemEditModal();
    return;
  }

  closeItemEditModal();

  if (type === 'category') {
    showQuickMsg('catStatusMsg', 'loading', '⏳ جاري تعديل القسم...');
    try {
      const res = await fetch(GOOGLE_SCRIPT_URL, {
        method: 'POST',
        body: JSON.stringify({
          action: "update_category",
          password: verifiedPassword || ADMIN_PASSWORD,
          old_category: oldValue,
          new_category: trimmed
        })
      });
      const data = await res.json();
      if (data.status === "success") {
        showQuickMsg('catStatusMsg', 'success', '✅ ' + (data.message || 'تم تعديل القسم بنجاح.'));
        await loadSheetData();
      } else {
        showQuickMsg('catStatusMsg', 'error', '❌ ' + (data.message || 'تعذر تعديل القسم.'));
      }
    } catch (err) {
      showQuickMsg('catStatusMsg', 'error', '❌ تعذر الاتصال بالسيرفر.');
    }
  } else if (type === 'size') {
    showQuickMsg('sizeStatusMsg', 'loading', '⏳ جاري تعديل المقاس...');
    try {
      const res = await fetch(GOOGLE_SCRIPT_URL, {
        method: 'POST',
        body: JSON.stringify({
          action: "update_size",
          password: verifiedPassword || ADMIN_PASSWORD,
          old_size: oldValue,
          new_size: trimmed
        })
      });
      const data = await res.json();
      if (data.status === "success") {
        showQuickMsg('sizeStatusMsg', 'success', '✅ ' + (data.message || 'تم تعديل المقاس بنجاح.'));
        await loadSheetData();
      } else {
        showQuickMsg('sizeStatusMsg', 'error', '❌ ' + (data.message || 'تعذر تعديل المقاس.'));
      }
    } catch (err) {
      showQuickMsg('sizeStatusMsg', 'error', '❌ تعذر الاتصال بالسيرفر.');
    }
  }
}

function appendCategoryOption(catName, selectIt = true) {
  const categorySelect = document.getElementById('prodCategory');
  const clean = String(catName || "").trim();
  if (!clean || !categorySelect) return;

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
  if (!availableCategories.includes(clean)) {
    availableCategories.push(clean);
    renderCategoriesList();
  }
  if (selectIt) {
    categorySelect.value = clean;
  }
}

function renderCategoriesList() {
  const box = document.getElementById('categoriesManageList');
  if (!box) return;
  if (!availableCategories.length) {
    box.innerHTML = '<div class="hint">لا توجد أقسام مسجلة.</div>';
    return;
  }
  box.innerHTML = availableCategories.map(cat => {
    const safeCat = escapeJsArg(cat);
    return `
      <div class="setting-row-item">
        <span class="setting-row-name">${cat}</span>
        <div class="setting-row-actions">
          <button type="button" class="btn-mini-edit" onclick="editCategory('${safeCat}')">✏️ تعديل</button>
          <button type="button" class="btn-mini-delete" onclick="deleteCategory('${safeCat}')">🗑️ حذف</button>
        </div>
      </div>
    `;
  }).join("");
}

function renderSizesList() {
  const box = document.getElementById('sizesManageList');
  if (!box) return;
  if (!availableSizes.length) {
    box.innerHTML = '<div class="hint">لا توجد مقاسات مسجلة.</div>';
    return;
  }
  box.innerHTML = availableSizes.map(sz => {
    const safeSz = escapeJsArg(sz);
    return `
      <div class="setting-row-item">
        <span class="setting-row-name">${sz}</span>
        <div class="setting-row-actions">
          <button type="button" class="btn-mini-edit" onclick="editSize('${safeSz}')">✏️ تعديل</button>
          <button type="button" class="btn-mini-delete" onclick="deleteSize('${safeSz}')">🗑️ حذف</button>
        </div>
      </div>
    `;
  }).join("");
}

function renderStoreSettings() {
  const box = document.getElementById('storeSettingsList');
  if (!box) return;
  const entries = Object.entries(storeSettingsObj || {});
  if (!entries.length) {
    box.innerHTML = '<div class="hint">لا توجد إعدادات مسجلة في صفحة Settings.</div>';
    return;
  }

  box.innerHTML = entries.map(([k, v], idx) => {
    const safeValAttr = String(v ?? "").replace(/"/g, '&quot;');
    const safeJsKey = escapeJsArg(k);

    return `
      <div class="setting-kv-card">
        <div class="setting-kv-key">${k}</div>
        <input type="text" id="setting-val-${idx}" value="${safeValAttr}" />
        <div class="setting-row-actions">
          <button type="button" class="btn-mini-edit" onclick="saveSettingItem(${idx}, '${safeJsKey}')">💾 حفظ</button>
          <button type="button" class="btn-mini-delete" onclick="deleteSettingItem('${safeJsKey}')">🗑️ حذف</button>
        </div>
      </div>
    `;
  }).join("");
}

async function autoUploadStoreImage(event, settingKey) {
  const file = event.target.files[0];
  if (!file) return;

  showStoreSettingsStatus('loading', `⏳ جاري رفع صورة ${settingKey} تلقائياً...`);

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  try {
    const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: 'POST',
      body: formData
    });
    const uploadData = await uploadRes.json();

    if (!uploadData.secure_url) {
      throw new Error(uploadData.error?.message || 'فشل رفع الصورة');
    }

    const saveRes = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: "save_setting",
        password: verifiedPassword || ADMIN_PASSWORD,
        key: settingKey,
        value: uploadData.secure_url
      })
    });
    const saveData = await saveRes.json();

    if (saveData.status === "success") {
      showStoreSettingsStatus('success', `✅ تم رفع وحفظ ${settingKey} تلقائياً!`);
      await loadSheetData();
    } else {
      showStoreSettingsStatus('error', '❌ ' + (saveData.message || 'تعذر حفظ الرابط في الإعدادات.'));
    }
  } catch (err) {
    showStoreSettingsStatus('error', '❌ حدث خطأ أثناء رفع الصورة تلقائياً.');
  } finally {
    event.target.value = '';
  }
}

async function addNewSetting() {
  const keyInput = document.getElementById('newSettingKeyInput');
  const valInput = document.getElementById('newSettingValInput');
  const btn = document.getElementById('addSettingBtn');

  const key = keyInput.value.trim();
  const value = valInput.value.trim();

  if (!key) {
    showStoreSettingsStatus('error', '❌ اكتب اسم الإعداد أولاً.');
    keyInput.focus();
    return;
  }

  btn.disabled = true;
  showStoreSettingsStatus('loading', '⏳ جاري حفظ الإعداد في صفحة Settings...');

  try {
    const res = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: "save_setting",
        password: verifiedPassword || ADMIN_PASSWORD,
        key: key,
        value: value
      })
    });
    const data = await res.json();
    if (data.status === "success") {
      showStoreSettingsStatus('success', '✅ ' + (data.message || 'تم حفظ الإعداد بنجاح.'));
      keyInput.value = '';
      valInput.value = '';
      await loadSheetData();
    } else {
      showStoreSettingsStatus('error', '❌ ' + (data.message || 'تعذر حفظ الإعداد.'));
    }
  } catch (err) {
    showStoreSettingsStatus('error', '❌ تعذر الاتصال بالسيرفر.');
  } finally {
    btn.disabled = false;
  }
}

async function saveSettingItem(index, keyName) {
  const input = document.getElementById(`setting-val-${index}`);
  if (!input) return;
  const newVal = input.value.trim();

  showStoreSettingsStatus('loading', `⏳ جاري تحديث "${keyName}"...`);
  try {
    const res = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: "save_setting",
        password: verifiedPassword || ADMIN_PASSWORD,
        key: keyName,
        value: newVal
      })
    });
    const data = await res.json();
    if (data.status === "success") {
      showStoreSettingsStatus('success', '✅ ' + (data.message || 'تم تحديث الإعداد بنجاح.'));
      await loadSheetData();
    } else {
      showStoreSettingsStatus('error', '❌ ' + (data.message || 'تعذر تحديث الإعداد.'));
    }
  } catch (err) {
    showStoreSettingsStatus('error', '❌ تعذر الاتصال بالسيرفر.');
  }
}

async function deleteSettingItem(keyName) {
  if (!confirm(`هل أنت متأكد من حذف الإعداد "${keyName}"؟`)) return;

  showStoreSettingsStatus('loading', `⏳ جاري حذف "${keyName}"...`);
  try {
    const res = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: "delete_setting",
        password: verifiedPassword || ADMIN_PASSWORD,
        key: keyName
      })
    });
    const data = await res.json();
    if (data.status === "success") {
      showStoreSettingsStatus('success', '✅ ' + (data.message || 'تم حذف الإعداد بنجاح.'));
      await loadSheetData();
    } else {
      showStoreSettingsStatus('error', '❌ ' + (data.message || 'تعذر حذف الإعداد.'));
    }
  } catch (err) {
    showStoreSettingsStatus('error', '❌ تعذر الاتصال بالسيرفر.');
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

function editCategory(oldName) {
  openItemEditModal({
    type: 'category',
    oldValue: oldName,
    title: '✏️ تعديل القسم',
    subtitle: `القسم الحالي: ${oldName}`,
    placeholder: 'اكتب الاسم الجديد للقسم...'
  });
}

async function deleteCategory(catName) {
  if (!confirm(`هل أنت متأكد من حذف القسم "${catName}"؟`)) return;

  showQuickMsg('catStatusMsg', 'loading', '⏳ جاري حذف القسم...');
  try {
    const res = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: "delete_category",
        password: verifiedPassword || ADMIN_PASSWORD,
        category: catName
      })
    });
    const data = await res.json();
    if (data.status === "success") {
      showQuickMsg('catStatusMsg', 'success', '✅ ' + (data.message || 'تم حذف القسم بنجاح.'));
      await loadSheetData();
    } else {
      showQuickMsg('catStatusMsg', 'error', '❌ ' + (data.message || 'تعذر حذف القسم.'));
    }
  } catch (err) {
    showQuickMsg('catStatusMsg', 'error', '❌ تعذر الاتصال بالسيرفر.');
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
      renderSizesList();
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

function editSize(oldSize) {
  openItemEditModal({
    type: 'size',
    oldValue: oldSize,
    title: '✏️ تعديل المقاس',
    subtitle: `المقاس الحالي: ${oldSize}`,
    placeholder: 'اكتب المقاس الجديد...'
  });
}

async function deleteSize(sizeVal) {
  if (!confirm(`هل أنت متأكد من حذف المقاس "${sizeVal}"؟`)) return;

  showQuickMsg('sizeStatusMsg', 'loading', '⏳ جاري حذف المقاس...');
  try {
    const res = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: "delete_size",
        password: verifiedPassword || ADMIN_PASSWORD,
        size: sizeVal
      })
    });
    const data = await res.json();
    if (data.status === "success") {
      showQuickMsg('sizeStatusMsg', 'success', '✅ ' + (data.message || 'تم حذف المقاس بنجاح.'));
      await loadSheetData();
    } else {
      showQuickMsg('sizeStatusMsg', 'error', '❌ ' + (data.message || 'تعذر حذف المقاس.'));
    }
  } catch (err) {
    showQuickMsg('sizeStatusMsg', 'error', '❌ تعذر الاتصال بالسيرفر.');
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
  if (!container) return;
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
  if (e.key === 'Escape') {
    if (document.getElementById('itemEditModal')?.classList.contains('open')) {
      closeItemEditModal();
    }
    if (document.getElementById('deleteConfirmModal')?.classList.contains('open')) {
      closeDeleteModal();
    }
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
  if (!listEl) return;
  const query = (document.getElementById('manageSearchInput')?.value || "").trim().toLowerCase();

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
    const safeId = escapeJsArg(prod.id);
    const safeName = escapeJsArg(prod.name);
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
  const prevCategory = categorySelect ? categorySelect.value : "";

  try {
    const response = await fetch(GOOGLE_SCRIPT_URL);
    const data = await response.json();

    if (data.status === "success") {
      storeSettingsObj = data.settings || {};
      renderStoreSettings();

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

      availableCategories = [...new Set(cats.map(c => String(c).trim()).filter(Boolean))];
      renderCategoriesList();

      if (categorySelect) {
        if (availableCategories.length > 0) {
          categorySelect.innerHTML = '<option value="" disabled selected>اختر القسم المناسب...</option>';
          availableCategories.forEach(cat => {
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
      }

      if (Array.isArray(data.sizes) && data.sizes.length > 0) {
        availableSizes = [...new Set(data.sizes.map(s => String(s).trim()).filter(Boolean))];
      }
      renderSizesList();
      refreshSizeDropdowns();
    } else {
      if (categorySelect) {
        categorySelect.innerHTML = '<option value="" disabled selected>لا توجد أقسام متاحة حالياً</option>';
      }
      renderCategoriesList();
      renderSizesList();
      renderStoreSettings();
    }
  } catch (err) {
    console.error("خطأ في جلب البيانات:", err);
    if (categorySelect) {
      categorySelect.innerHTML = '<option value="" disabled selected>خطأ في تحميل الأقسام</option>';
    }
    const listEl = document.getElementById('productsManageList');
    if (listEl) listEl.innerHTML = '<div class="hint">تعذر تحميل قائمة المنتجات.</div>';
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