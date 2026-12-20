const token = document.querySelector('meta[name="editor-token"]').content
const schema = JSON.parse(document.querySelector('meta[name="editor-schema"]').content)
const limits = schema.CONTENT_LIMITS
const topicTargets = schema.TOPIC_TARGETS
const state = {
  content: null,
  original: null,
  hash: '',
  images: [],
  branch: '',
  tab: 'About',
  errors: [],
  backups: [],
  savedMessage: '',
  busy: false,
}

const tabNames = ['About', 'Highlights', 'Education', 'Projects', 'Skills', 'Certifications', 'GfG badges']
const tabs = document.querySelector('#tabs')
const form = document.querySelector('#editor-form')
const saveButton = document.querySelector('#save-button')
const saveStatus = document.querySelector('#save-status')
const errorSummary = document.querySelector('#error-summary')
const previewPanel = document.querySelector('#preview-panel')
const previewFrame = document.querySelector('#site-preview')
const publishButton = document.querySelector('#publish-button')
const publishConfirm = document.querySelector('#publish-confirm')

function makeElement(tag, attributes = {}, children = []) {
  const element = document.createElement(tag)
  for (const [name, value] of Object.entries(attributes)) {
    if (name === 'text') element.textContent = value
    else if (name === 'className') element.className = value
    else if (name === 'hidden') element.hidden = value
    else if (value !== undefined && value !== null) element.setAttribute(name, String(value))
  }
  for (const child of children) element.append(child)
  return element
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function getValue(path) {
  return path.replace(/\[(\d+)\]/g, '.$1').split('.').reduce((value, key) => value[key], state.content)
}

function setValue(path, value) {
  const keys = path.replace(/\[(\d+)\]/g, '.$1').split('.')
  const last = keys.pop()
  const parent = keys.reduce((current, key) => current[key], state.content)
  parent[last] = value
}

function isDirty() {
  return JSON.stringify(state.content) !== JSON.stringify(state.original)
}

function updateStatus() {
  const dirty = isDirty()
  if (dirty) state.savedMessage = ''
  saveButton.disabled = !dirty || state.busy
  saveStatus.textContent = state.busy
    ? 'Working…'
    : dirty
      ? 'Unsaved changes'
      : state.savedMessage || 'No unsaved changes'
  updatePublishButton()
}

function fieldErrors(path) {
  return state.errors.filter((message) => message.startsWith(`${path} `) || message.startsWith(`${path}:`))
}

function makeField(labelText, path, value, options = {}) {
  const {
    max = limits.shortText,
    multiline = false,
    type = 'text',
    placeholder = '',
    onChange,
  } = options
  const id = `field-${path.replace(/[^a-z0-9]+/gi, '-')}`
  const wrapper = makeElement('div', { className: 'field' })
  const label = makeElement('label', { className: 'field-label', for: id, text: labelText })
  const control = makeElement(multiline ? 'textarea' : 'input', {
    id,
    name: path,
    maxlength: max,
    placeholder,
    'data-field-path': path,
  })
  if (!multiline) control.type = type
  if (multiline) control.rows = 4
  control.value = value === undefined || value === null ? '' : String(value)

  const counter = makeElement('span', { className: 'field-hint' })
  const updateCounter = () => {
    counter.textContent = `${control.value.length} / ${max} characters`
  }
  updateCounter()

  const errors = fieldErrors(path)
  if (errors.length) wrapper.classList.add('invalid')
  control.addEventListener('input', () => {
    const nextValue = onChange ? onChange(control.value) : control.value
    setValue(path, nextValue)
    state.savedMessage = ''
    state.errors = state.errors.filter((message) => !message.startsWith(`${path} `) && !message.startsWith(`${path}:`))
    wrapper.classList.toggle('invalid', fieldErrors(path).length > 0)
    wrapper.querySelectorAll('.field-error').forEach((error) => error.remove())
    for (const error of fieldErrors(path)) wrapper.append(makeElement('span', { className: 'field-error', text: error }))
    errorSummary.hidden = state.errors.length === 0
    errorSummary.textContent = state.errors.join(' · ')
    updateCounter()
    updateStatus()
  })

  wrapper.append(label, control, counter)
  for (const error of errors) wrapper.append(makeElement('span', { className: 'field-error', text: error }))
  return wrapper
}

function makeSelectField(labelText, path, value, choices) {
  const id = `field-${path.replace(/[^a-z0-9]+/gi, '-')}`
  const wrapper = makeElement('div', { className: 'field' })
  const label = makeElement('label', { className: 'field-label', for: id, text: labelText })
  const select = makeElement('select', { id, name: path, 'data-field-path': path })
  const errors = fieldErrors(path)
  if (errors.length) wrapper.classList.add('invalid')
  for (const choice of choices) {
    select.append(makeElement('option', { value: choice.value, text: choice.label }))
  }
  select.value = value
  select.addEventListener('change', () => {
    setValue(path, select.value)
    state.errors = state.errors.filter((message) => !message.startsWith(`${path} `) && !message.startsWith(`${path}:`))
    wrapper.classList.toggle('invalid', fieldErrors(path).length > 0)
    wrapper.querySelectorAll('.field-error').forEach((error) => error.remove())
    for (const error of fieldErrors(path)) wrapper.append(makeElement('span', { className: 'field-error', text: error }))
    errorSummary.hidden = state.errors.length === 0
    errorSummary.textContent = state.errors.join(' · ')
    updateStatus()
  })
  wrapper.append(label, select)
  for (const error of errors) wrapper.append(makeElement('span', { className: 'field-error', text: error }))
  return wrapper
}

function makeAction(label, action, className = 'secondary-button', ariaLabel = label) {
  const button = makeElement('button', {
    type: 'button',
    className,
    'aria-label': ariaLabel,
    text: label,
  })
  button.addEventListener('click', action)
  return button
}

function makeMoveButtons(arrayPath, index, length) {
  const actions = makeElement('div', { className: 'item-actions' })
  actions.append(
    makeAction('Move up', () => moveItem(arrayPath, index, -1), 'icon-button', `Move item ${index + 1} up`),
    makeAction('Move down', () => moveItem(arrayPath, index, 1), 'icon-button', `Move item ${index + 1} down`),
  )
  actions.children[0].disabled = index === 0
  actions.children[1].disabled = index === length - 1
  return actions
}

function moveItem(path, index, direction) {
  const list = getValue(path)
  const next = index + direction
  if (next < 0 || next >= list.length) return
  ;[list[index], list[next]] = [list[next], list[index]]
  renderTab()
  updateStatus()
}

function addButton(label, action, maximum, currentCount) {
  const button = makeAction(label, action, 'primary-button')
  button.classList.add('add-button')
  if (maximum !== undefined && currentCount >= maximum) button.disabled = true
  return button
}

function appendHeader(container, title) {
  container.append(makeElement('h2', { className: 'form-section-title', text: title }))
}

function renderAbout(container) {
  appendHeader(container, 'About')
  state.content.about.paragraphs.forEach((value, index) => {
    container.append(makeField(`Paragraph ${index + 1}`, `about.paragraphs[${index}]`, value, {
      max: limits.paragraph,
      multiline: true,
    }))
  })
  container.append(makeElement('h3', { text: 'Topic links' }))
  state.content.about.topics.forEach((topic, index) => {
    const card = makeElement('section', { className: 'item-card', 'aria-label': `Topic link ${index + 1}` })
    card.append(
      makeField('Label', `about.topics[${index}].label`, topic.label),
      makeSelectField(
        'Target section',
        `about.topics[${index}].target`,
        topic.target,
        topicTargets.map((target) => ({ value: target, label: target })),
      ),
      makeAction('Remove topic link', () => {
        state.content.about.topics.splice(index, 1)
        renderTab()
        updateStatus()
      }, 'secondary-button'),
    )
    container.append(card)
  })
  container.append(addButton('Add topic link', () => {
    state.content.about.topics.push({ label: '', target: topicTargets[0] })
    renderTab()
    updateStatus()
  }, limits.topics, state.content.about.topics.length))
}

function renderHighlights(container) {
  appendHeader(container, 'Highlights')
  container.append(makeElement('h3', { text: 'Achievements' }))
  state.content.highlights.achievements.forEach((achievement, index) => {
    const card = makeElement('section', { className: 'item-card', 'aria-label': `Achievement ${index + 1}` })
    card.append(
      makeField(`Achievement ${index + 1}`, `highlights.achievements[${index}]`, achievement),
      makeMoveButtons('highlights.achievements', index, state.content.highlights.achievements.length),
      makeAction('Remove achievement', () => {
        state.content.highlights.achievements.splice(index, 1)
        renderTab()
        updateStatus()
      }, 'secondary-button'),
    )
    container.append(card)
  })
  container.append(addButton('Add achievement', () => {
    state.content.highlights.achievements.push('')
    renderTab()
    updateStatus()
  }, limits.achievements, state.content.highlights.achievements.length))
  container.append(
    makeField('Strengths', 'highlights.strengths', state.content.highlights.strengths, { multiline: true }),
    makeField('Career objective (optional)', 'highlights.careerObjective', state.content.highlights.careerObjective, {
      multiline: true,
    }),
  )
}

function renderEducation(container) {
  appendHeader(container, 'Education')
  const fieldLabels = {
    institution: 'Institution',
    degree: 'Degree',
    graduation: 'Graduation text',
    cgpaLabel: 'CGPA label',
  }
  for (const key of Object.keys(fieldLabels)) {
    container.append(makeField(
      fieldLabels[key],
      `education.${key}`,
      state.content.education[key],
    ))
  }
  container.append(makeField(
    'CGPA value (leave empty to hide the CGPA line)',
    'education.cgpaValue',
    state.content.education.cgpaValue,
  ))
}

function projectTemplate() {
  return {
    badge: '',
    title: '',
    description: '',
    stack: [],
    repoUrl: '',
    liveUrl: '',
    image: state.images[0] || '',
    imageAlt: '',
  }
}

function makeProjectStackEditor(projectIndex, stack) {
  const wrapper = makeElement('div', { className: 'field stack-editor' })
  const inputId = `project-stack-input-${projectIndex}`
  wrapper.append(makeElement('label', { className: 'field-label', for: inputId, text: 'Technology stack chips' }))
  const chips = makeElement('div', {
    className: 'chip-list',
    role: 'list',
    'aria-label': `Project ${projectIndex + 1} technology stack`,
  })
  stack.forEach((technology, itemIndex) => {
    const chip = makeElement('span', { className: 'stack-chip', role: 'listitem' })
    chip.append(
      makeElement('span', { text: technology }),
      makeAction('Remove', () => {
        state.content.projects[projectIndex].stack.splice(itemIndex, 1)
        renderTab()
        updateStatus()
        form.querySelector(`#${inputId}`)?.focus()
      }, 'chip-remove', `Remove ${technology} from project stack`),
    )
    chips.append(chip)
  })

  const input = makeElement('input', {
    id: inputId,
    type: 'text',
    maxlength: limits.shortText,
    placeholder: 'Type a technology and press Enter',
    'aria-label': 'Add a technology chip',
  })
  const counter = makeElement('span', { className: 'field-hint', text: `0 / ${limits.shortText} characters; ${stack.length} / ${limits.projectStack} items` })
  input.addEventListener('input', () => {
    counter.textContent = `${input.value.length} / ${limits.shortText} characters; ${stack.length} / ${limits.projectStack} items`
  })
  const addChip = () => {
    const technology = input.value.trim()
    if (!technology || stack.length >= limits.projectStack || technology.length > limits.shortText) return
    state.content.projects[projectIndex].stack.push(technology)
    renderTab()
    updateStatus()
    form.querySelector(`#${inputId}`)?.focus()
  }
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      addChip()
    }
  })
  const add = makeAction('Add technology chip', addChip, 'secondary-button')
  add.disabled = stack.length >= limits.projectStack
  wrapper.append(chips, input, counter, add)
  return wrapper
}

function webpBlob(canvas, quality) {
  return new Promise((resolveBlob) => canvas.toBlob(resolveBlob, 'image/webp', quality))
}

function safeSuggestedName(fileName) {
  const stem = fileName.replace(/\.[^.]+$/, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `${stem}.webp`
}

async function uploadImage(file, index, card) {
  const status = card.querySelector('.upload-status')
  status.textContent = 'Resizing image in this browser…'
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 1400 / bitmap.width)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('This browser could not create an image canvas')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    let blob = await webpBlob(canvas, 0.82)
    for (const quality of [0.72, 0.62, 0.52]) {
      if (blob && blob.size <= 600 * 1024) break
      blob = await webpBlob(canvas, quality)
    }
    if (!blob || blob.type !== 'image/webp') throw new Error('This browser could not encode WebP images')
    if (blob.size > 600 * 1024) throw new Error('The WebP is still larger than 600 KB; choose a smaller image')

    const response = await fetch('/api/upload-image', {
      method: 'POST',
      headers: {
        'X-Editor-Token': token,
        'Content-Type': 'image/webp',
        'X-File-Name': safeSuggestedName(file.name),
      },
      body: blob,
    })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || 'Image upload failed')
    if (!state.images.includes(result.path)) state.images.push(result.path)
    state.content.projects[index].image = result.path
    renderTab()
    const refreshedStatus = form.querySelector(`#image-upload-${index}`)?.parentElement.querySelector('.upload-status')
    if (refreshedStatus) refreshedStatus.textContent = 'Uploaded and selected. Save to apply it to the portfolio.'
    updateStatus()
  } catch (error) {
    status.textContent = error.message
  }
}

function renderProjects(container) {
  appendHeader(container, 'Projects')
  state.content.projects.forEach((project, index) => {
    const card = makeElement('section', { className: 'item-card', 'aria-label': `Project ${index + 1}` })
    card.append(makeElement('h3', { text: `Project ${index + 1}: ${project.title || 'New project'}` }))
    card.append(
      makeField('Badge', `projects[${index}].badge`, project.badge),
      makeField('Title', `projects[${index}].title`, project.title, { max: limits.projectTitle }),
      makeField('Description', `projects[${index}].description`, project.description, {
        max: limits.projectDescription,
        multiline: true,
      }),
      makeProjectStackEditor(index, project.stack),
      makeField('Repository URL (HTTPS)', `projects[${index}].repoUrl`, project.repoUrl),
      makeField('Live URL (HTTPS)', `projects[${index}].liveUrl`, project.liveUrl),
      makeSelectField(
        'Project image',
        `projects[${index}].image`,
        project.image,
        state.images.map((image) => ({ value: image, label: image })),
      ),
      makeField('Image alt text', `projects[${index}].imageAlt`, project.imageAlt),
    )

    const uploadLabelId = `image-upload-label-${index}`
    const uploadId = `image-upload-${index}`
    const uploadLabel = makeElement('label', {
      className: 'field-label',
      for: uploadId,
      id: uploadLabelId,
      text: 'Upload a new image (resized and converted to WebP in this browser)',
    })
    const uploadInput = makeElement('input', {
      id: uploadId,
      type: 'file',
      accept: 'image/*',
      'aria-labelledby': uploadLabelId,
    })
    uploadInput.addEventListener('change', () => {
      if (uploadInput.files && uploadInput.files[0]) uploadImage(uploadInput.files[0], index, card)
    })
    const uploadStatus = makeElement('p', { className: 'field-hint upload-status', role: 'status' })
    const uploadArea = makeElement('div', { className: 'field' })
    uploadArea.append(uploadLabel, uploadInput, uploadStatus)
    card.append(uploadArea)
    card.append(
      makeMoveButtons('projects', index, state.content.projects.length),
      makeAction('Remove project', () => {
        if (!window.confirm(`Remove project "${project.title || 'New project'}"? This cannot be undone before saving.`)) return
        state.content.projects.splice(index, 1)
        renderTab()
        updateStatus()
      }, 'secondary-button'),
    )
    container.append(card)
  })
  container.append(addButton('Add project', () => {
    state.content.projects.push(projectTemplate())
    renderTab()
    updateStatus()
  }, limits.projects, state.content.projects.length))
}

function renderSkills(container) {
  appendHeader(container, 'Skills')
  state.content.skills.forEach((group, index) => {
    const card = makeElement('section', { className: 'item-card', 'aria-label': `Skill group ${index + 1}` })
    card.append(
      makeElement('h3', { text: `Skill group ${index + 1}` }),
      makeField('Group name', `skills[${index}].group`, group.group),
      makeField('Items (comma or newline separated, up to 20 items)', `skills[${index}].items`, group.items.join(', '), {
        max: limits.skillItems * limits.shortText + limits.skillItems,
        multiline: true,
        onChange: (value) => value.split(/[,\n]/).map((item) => item.trim()).filter(Boolean),
      }),
      makeAction('Remove skill group', () => {
        state.content.skills.splice(index, 1)
        renderTab()
        updateStatus()
      }, 'secondary-button'),
    )
    container.append(card)
  })
  container.append(addButton('Add skill group', () => {
    state.content.skills.push({ group: '', items: [] })
    renderTab()
    updateStatus()
  }, limits.skillGroups, state.content.skills.length))
}

function certificationTemplate() {
  return { title: '', issuer: '', year: '', url: '', project: '' }
}

function renderCertifications(container) {
  appendHeader(container, 'Certifications')
  state.content.certifications.forEach((certification, index) => {
    const card = makeElement('section', { className: 'item-card', 'aria-label': `Certification ${index + 1}` })
    card.append(
      makeElement('h3', { text: `Certification ${index + 1}` }),
      makeField('Title', `certifications[${index}].title`, certification.title, { max: limits.certificationTitle }),
      makeField('Issuer', `certifications[${index}].issuer`, certification.issuer),
      makeField('Year (optional)', `certifications[${index}].year`, certification.year ?? ''),
      makeField('Verification URL (HTTPS, optional)', `certifications[${index}].url`, certification.url ?? ''),
      makeField('Related project (optional)', `certifications[${index}].project`, certification.project ?? ''),
      makeAction('Remove certificate', () => {
        if (!window.confirm(`Remove certification "${certification.title || 'Untitled'}"? This cannot be undone before saving.`)) return
        state.content.certifications.splice(index, 1)
        renderTab()
        updateStatus()
      }, 'secondary-button'),
    )
    container.append(card)
  })
  container.append(addButton('Add certificate', () => {
    state.content.certifications.push(certificationTemplate())
    renderTab()
    updateStatus()
  }, limits.certifications, state.content.certifications.length))
}

function renderBadges(container) {
  appendHeader(container, 'GfG badges')
  state.content.gfgBadges.forEach((badge, index) => {
    const card = makeElement('section', { className: 'item-card', 'aria-label': `GeeksforGeeks badge ${index + 1}` })
    card.append(
      makeField(`Badge ${index + 1} name`, `gfgBadges[${index}].name`, badge.name),
      makeAction('Remove badge', () => {
        state.content.gfgBadges.splice(index, 1)
        renderTab()
        updateStatus()
      }, 'secondary-button'),
    )
    container.append(card)
  })
  container.append(addButton('Add badge', () => {
    state.content.gfgBadges.push({ name: '' })
    renderTab()
    updateStatus()
  }))
}

function renderTabButtons() {
  tabs.replaceChildren()
  for (const name of tabNames) {
    const button = makeElement('button', {
      className: 'tab',
      type: 'button',
      role: 'tab',
      id: `tab-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      'aria-selected': String(state.tab === name),
      'aria-controls': 'editor-form',
      tabindex: state.tab === name ? '0' : '-1',
      text: name,
    })
    button.addEventListener('click', () => {
      state.tab = name
      renderTabButtons()
      renderTab()
    })
    button.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      let nextIndex = tabNames.indexOf(state.tab)
      if (event.key === 'Home') nextIndex = 0
      else if (event.key === 'End') nextIndex = tabNames.length - 1
      else nextIndex = (nextIndex + (event.key === 'ArrowRight' ? 1 : -1) + tabNames.length) % tabNames.length
      state.tab = tabNames[nextIndex]
      renderTabButtons()
      renderTab()
      tabs.querySelector('[aria-selected="true"]').focus()
    })
    tabs.append(button)
  }
}

function renderTab() {
  form.replaceChildren()
  form.setAttribute('aria-labelledby', `tab-${state.tab.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`)
  const renderers = {
    About: renderAbout,
    Highlights: renderHighlights,
    Education: renderEducation,
    Projects: renderProjects,
    Skills: renderSkills,
    Certifications: renderCertifications,
    'GfG badges': renderBadges,
  }
  renderers[state.tab](form)
  renderBackups(form)
}

function renderBackups(container) {
  const tools = makeElement('div', { className: 'backup-tools' })
  const label = makeElement('label', { for: 'backup-select', text: 'Backups' })
  const select = makeElement('select', { id: 'backup-select' })
  select.append(makeElement('option', { value: '', text: 'Choose a saved backup' }))
  for (const backup of state.backups) {
    select.append(makeElement('option', { value: backup.name, text: `${backup.name} — ${new Date(backup.modifiedAt).toLocaleString()}` }))
  }
  label.append(select)
  const restore = makeAction('Restore backup', async () => {
    if (!select.value) return
    if (!window.confirm('Restore this backup? Current content will be backed up first and your unsaved edits will be discarded.')) return
    try {
      state.busy = true
      updateStatus()
      await api('/api/restore', { method: 'POST', body: JSON.stringify({ name: select.value }) })
      await loadContent()
      await loadBackups()
      state.savedMessage = 'Backup restored'
      saveStatus.textContent = state.savedMessage
    } catch (error) {
      showError(error.message)
    } finally {
      state.busy = false
      updateStatus()
    }
  })
  restore.disabled = !state.backups.length
  tools.append(label, restore)
  container.append(tools)
}

async function api(url, options = {}) {
  const headers = new Headers(options.headers || {})
  headers.set('X-Editor-Token', token)
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const response = await fetch(url, { ...options, headers, credentials: 'same-origin' })
  let result
  try {
    result = await response.json()
  } catch {
    throw new Error(`Editor request failed with HTTP ${response.status}`)
  }
  if (!response.ok) {
    const error = new Error(result.error || `Editor request failed with HTTP ${response.status}`)
    error.status = response.status
    error.details = result.errors || []
    error.buildOutput = result.buildOutput || ''
    error.commitHash = result.commitHash || ''
    error.pushOutput = result.pushOutput || ''
    throw error
  }
  return result
}

function showError(message) {
  saveStatus.textContent = 'Action failed'
  errorSummary.textContent = message
  errorSummary.hidden = false
}

async function loadContent() {
  const result = await api('/api/content')
  state.content = clone(result.content)
  state.original = clone(result.content)
  state.savedMessage = ''
  state.hash = result.hash
  state.images = result.images
  state.errors = []
  errorSummary.hidden = true
  renderTabButtons()
  renderTab()
  updateStatus()
}

async function loadBackups() {
  const result = await api('/api/backups')
  state.backups = result.backups
  renderTab()
}

async function loadPublishPreview() {
  const result = await api('/api/publish-preview')
  state.branch = result.branch
  document.querySelector('#branch-name').textContent = result.branch
  document.querySelector('#publish-branch').textContent = result.branch
  document.querySelector('#publish-remote').textContent = result.remote
    ? `Origin remote: ${result.remote}`
    : 'No origin remote is configured.'
  const files = document.querySelector('#publish-files')
  files.replaceChildren()
  if (result.files.length === 0) {
    files.append(makeElement('li', { text: 'No allowed content or project-image changes' }))
  } else {
    for (const file of result.files) files.append(makeElement('li', { text: file }))
  }
  document.querySelector('#live-warning').hidden = result.branch !== 'main'
  updatePublishButton()
}

function updatePublishButton() {
  if (!publishButton) return
  publishButton.disabled = state.busy || !state.branch || publishConfirm.value !== state.branch
}

publishConfirm.addEventListener('input', () => {
  document.querySelector('#publish-confirm-counter').textContent =
    `${publishConfirm.value.length} characters · must exactly match the branch name`
  updatePublishButton()
})
document.querySelector('#publish-note').addEventListener('input', (event) => {
  document.querySelector('#publish-note-counter').textContent =
    `${event.currentTarget.value.length} / 100 characters`
})

saveButton.addEventListener('click', async () => {
  if (!isDirty() || state.busy) return
  state.busy = true
  state.errors = []
  errorSummary.hidden = true
  updateStatus()
  try {
    const result = await api('/api/content', {
      method: 'PUT',
      body: JSON.stringify({ content: state.content, hash: state.hash }),
    })
    state.hash = result.hash
    state.original = clone(state.content)
    const time = new Date(result.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    state.savedMessage = `Saved at ${time}`
    saveStatus.textContent = state.savedMessage
    await loadPublishPreview()
    await loadBackups()
  } catch (error) {
    if (error.status === 422) {
      state.errors = error.details
      errorSummary.textContent = error.details.join(' · ')
      errorSummary.hidden = false
      renderTab()
    } else if (error.status === 409) {
      const reload = window.confirm('File changed on disk. Reload from disk and discard your unsaved edits?')
      if (reload) await loadContent()
      else showError('File changed on disk. Save is blocked until you reload.')
    } else {
      showError(error.message)
    }
  } finally {
    state.busy = false
    updateStatus()
  }
})

document.querySelector('#desktop-preview').addEventListener('click', (event) => {
  previewPanel.classList.remove('phone')
  event.currentTarget.classList.add('selected')
  event.currentTarget.setAttribute('aria-pressed', 'true')
  const phone = document.querySelector('#phone-preview')
  phone.classList.remove('selected')
  phone.setAttribute('aria-pressed', 'false')
})

document.querySelector('#phone-preview').addEventListener('click', (event) => {
  previewPanel.classList.add('phone')
  event.currentTarget.classList.add('selected')
  event.currentTarget.setAttribute('aria-pressed', 'true')
  const desktop = document.querySelector('#desktop-preview')
  desktop.classList.remove('selected')
  desktop.setAttribute('aria-pressed', 'false')
})

document.querySelector('#reload-preview').addEventListener('click', () => {
  previewFrame.contentWindow.location.reload()
})

document.querySelector('#small-preview-toggle').addEventListener('click', (event) => {
  const isOpen = previewPanel.classList.toggle('open')
  event.currentTarget.setAttribute('aria-expanded', String(isOpen))
  event.currentTarget.textContent = isOpen ? 'Hide preview' : 'Show preview'
  if (isOpen) previewPanel.scrollIntoView({ behavior: 'smooth', block: 'start' })
})

publishButton.addEventListener('click', async () => {
  if (publishConfirm.value !== state.branch || state.busy) return
  state.busy = true
  updatePublishButton()
  const status = document.querySelector('#publish-status')
  status.textContent = 'Building and publishing…'
  try {
    const result = await api('/api/publish', {
      method: 'POST',
      body: JSON.stringify({
        confirm: publishConfirm.value,
        note: document.querySelector('#publish-note').value,
      }),
    })
    const lines = [
      result.commitHash ? `Commit ${result.commitHash}` : '',
      result.pushOutput || '',
      result.buildOutput || '',
      result.wouldRun ? `Dry run: ${result.wouldRun.join(' · ')}` : '',
    ].filter(Boolean)
    status.textContent = lines.join(' — ')
    await loadPublishPreview()
  } catch (error) {
    status.textContent = [
      error.message,
      error.details && error.details.length ? error.details.join(' · ') : '',
      error.commitHash ? `Commit ${error.commitHash}` : '',
      error.pushOutput,
      error.buildOutput,
    ].filter(Boolean).join(' — ')
  } finally {
    state.busy = false
    updatePublishButton()
  }
})

window.addEventListener('beforeunload', (event) => {
  if (!state.content || !isDirty()) return
  event.preventDefault()
  event.returnValue = ''
})

async function initialize() {
  try {
    await loadContent()
    await loadBackups()
    await loadPublishPreview()
    saveStatus.textContent = 'No unsaved changes'
  } catch (error) {
    showError(error.message)
  }
}

initialize()
