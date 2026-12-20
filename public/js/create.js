/**
 * PulseLoop Create Post Page Controller (create.html)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const currentUser = await PulseAPI.requireAuth();
  if (!currentUser) return;

  PulseNav.render({ active: 'create', user: currentUser });

  const form = document.getElementById('create-post-form');
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('post-image-input');
  const previewBox = document.getElementById('upload-preview-box');
  const previewImg = document.getElementById('upload-preview-img');
  const changeImgBtn = document.getElementById('change-img-btn');
  const removeImgBtn = document.getElementById('remove-img-btn');
  const captionInput = document.getElementById('post-caption');
  const locationInput = document.getElementById('post-location');
  const charCounter = document.getElementById('caption-counter');
  const errBox = document.getElementById('create-error');
  const submitBtn = document.getElementById('publish-btn');

  let selectedFile = null;
  const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];

  function showFilePreview(file) {
    errBox.classList.remove('visible');
    if (!ALLOWED_TYPES.includes(file.type)) {
      errBox.textContent = 'Only JPEG, PNG, GIF, and WebP images are supported.';
      errBox.classList.add('visible');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      errBox.textContent = 'Image is too large. Please choose a file under 5 MB.';
      errBox.classList.add('visible');
      return;
    }
    selectedFile = file;
    previewImg.src = URL.createObjectURL(file);
    dropzone.style.display = 'none';
    previewBox.style.display = 'block';
  }

  function clearFile() {
    selectedFile = null;
    fileInput.value = '';
    previewImg.src = '';
    previewBox.style.display = 'none';
    dropzone.style.display = 'block';
  }

  dropzone.addEventListener('click', () => fileInput.click());
  changeImgBtn.addEventListener('click', () => fileInput.click());
  removeImgBtn.addEventListener('click', clearFile);

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) showFilePreview(file);
  });

  ['dragenter', 'dragover'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
    });
  });

  dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) showFilePreview(file);
  });

  captionInput.addEventListener('input', () => {
    const len = captionInput.value.length;
    charCounter.textContent = `${len} / 2200`;
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBox.classList.remove('visible');

    const caption = captionInput.value.trim();
    const location = locationInput.value.trim();

    if (!selectedFile && !caption) {
      errBox.textContent = 'Please upload an image or write a caption before publishing.';
      errBox.classList.add('visible');
      return;
    }

    const formData = new FormData();
    formData.append('caption', caption);
    formData.append('location', location);
    if (selectedFile) formData.append('image', selectedFile);

    submitBtn.disabled = true;
    submitBtn.textContent = 'Publishing...';
    try {
      await PulseAPI.request('/api/posts', {
        method: 'POST',
        body: formData,
      });
      PulseAPI.toast('Post published successfully! 🎉', 'success');
      setTimeout(() => {
        window.location.href = '/';
      }, 450);
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.add('visible');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Publish Post';
    }
  });
});
