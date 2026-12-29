(() => {
  const M = (globalThis.__DTL_CREATE_MODEL = {});
  const clone = value => JSON.parse(JSON.stringify(value));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  let seq = 0;

  const ID_RE = /^[A-Za-z0-9_-]{1,60}$/;
  const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;

  function newId(prefix = 'doc') {
    seq += 1;
    return `${prefix}-${Date.now().toString(36)}-${seq.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function activeBreakpoint(entries, widthPx) {
    let found = null;
    for (const entry of entries || []) {
      if (entry.minWidthPx <= widthPx) found = entry;
    }
    return found;
  }

  function isEmail(value) {
    return EMAIL_RE.test(String(value).trim());
  }

  function hrefError(href, anchors) {
    if (href === null || href === undefined) return '';
    if (typeof href !== 'string') return '链接目标必须是文字或 null';
    const value = href.trim();
    if (value === '') return '';
    if (/^#[A-Za-z0-9_-]+$/.test(value)) {
      return anchors.has(value) ? '' : '本页没有这个区块；请从本页区块列表里选一个';
    }
    if (/^https:\/\//i.test(value)) {
      try {
        const url = new URL(value);
        if (url.protocol === 'https:' && url.hostname && !url.username && !url.password) return '';
      } catch {
        /* fall through */
      }
      return '请输入完整的 https:// 链接';
    }
    if (/^mailto:/i.test(value)) {
      const address = value.slice(7).split('?')[0].trim();
      return isEmail(address) ? '' : '请输入有效的邮箱地址';
    }
    if (/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@/.test(value)) {
      return isEmail(value) ? '' : '请输入有效的邮箱地址';
    }
    return '请输入 https:// 链接、#本页区块或邮箱地址（直接填邮箱即可）';
  }

  function safeHref(href, anchors) {
    if (href === null || href === undefined || href === '') return null;
    if (typeof href !== 'string') return null;
    const value = href.trim();
    if (!value || hrefError(value, anchors) !== '') return null;
    if (isEmail(value)) return `mailto:${value}`;
    if (/^mailto:/i.test(value)) return `mailto:${value.slice(7).split('?')[0].trim()}`;
    return value;
  }

  function themeById(template, themeId) {
    return (template.themes || []).find(theme => theme.id === themeId) || null;
  }

  function blockDef(template, block) {
    if (!block) return null;
    if (typeof block === 'string') return template.blocks[block] || null;
    return template.blocks[block.kind] || null;
  }

  function assetFor(theme, index = 0) {
    const assets = theme && Array.isArray(theme.assets) ? theme.assets : [];
    if (!assets.length) return '';
    return assets[((index % assets.length) + assets.length) % assets.length];
  }

  function blankItem(fieldDef, theme, itemIndex) {
    const item = { id: newId('item') };
    for (const [key, def] of Object.entries(fieldDef.itemFields || {})) {
      if (def.type === 'id') continue;
      if (def.type === 'text') item[key] = '';
      else if (def.type === 'href') item[key] = null;
      else if (def.type === 'asset') item[key] = assetFor(theme, itemIndex);
    }
    return item;
  }

  function blankFields(def, theme) {
    const fields = {};
    let listIndex = 0;
    for (const [name, fieldDef] of Object.entries(def.fields || {})) {
      if (fieldDef.type === 'list') {
        const count = Number.isInteger(fieldDef.blankItems) ? fieldDef.blankItems : 0;
        const list = [];
        for (let index = 0; index < count; index += 1) {
          list.push(blankItem(fieldDef, theme, index + listIndex));
        }
        fields[name] = list;
        listIndex += count;
      } else if (fieldDef.type === 'href') {
        fields[name] = null;
      } else if (fieldDef.type === 'asset') {
        fields[name] = assetFor(theme, 0);
      } else if (fieldDef.type === 'text') {
        fields[name] = '';
      }
    }
    return fields;
  }

  function instantiateBlock(template, theme, kind, id) {
    const def = blockDef(template, kind);
    if (!def) throw new Error(`未知区块类型：${kind}`);
    return {
      id: id || newId(kind),
      kind,
      fields: blankFields(def, theme),
    };
  }

  function defaultLayoutFor(template, theme, blockId, kind) {
    const def = blockDef(template, kind);
    if (!def || !def.layout) return null;
    let preferred = (theme && theme.layout && theme.layout[blockId]) || null;
    if (!preferred && theme && Array.isArray(theme.skeleton)) {
      const sameKind = theme.skeleton.find(entry => entry.kind === kind && theme.layout && theme.layout[entry.id]);
      if (sameKind) preferred = theme.layout[sameKind.id];
    }
    preferred = preferred || {};
    if (def.layout.type === 'split') {
      const ratio = typeof preferred.ratio === 'number' ? preferred.ratio : def.layout.defaultRatio;
      return { ratio: Math.round(clamp(ratio, def.layout.minFirstRatio, def.layout.maxFirstRatio) * 1000) / 1000 };
    }
    if (def.layout.type === 'media') {
      const aspect = def.layout.aspects.includes(preferred.aspect) ? preferred.aspect : def.layout.defaultAspect;
      const spacing = def.layout.spacings.includes(preferred.spacing) ? preferred.spacing : def.layout.defaultSpacing;
      return { aspect, spacing };
    }
    const columns = Number.isInteger(preferred.columns) && def.layout.desktopColumns.includes(preferred.columns)
      ? preferred.columns
      : def.layout.defaultColumns;
    return { columns };
  }

  function buildBlocks(template, theme, { sample = false } = {}) {
    const blocks = [];
    const layout = {};
    for (const entry of theme.skeleton || []) {
      const block = instantiateBlock(template, theme, entry.kind, entry.id);
      if (sample && theme.sample && theme.sample[entry.id]) {
        const sampleFields = clone(theme.sample[entry.id]);
        for (const [key, def] of Object.entries(blockDef(template, entry.kind).fields)) {
          if (Object.prototype.hasOwnProperty.call(sampleFields, key)) block.fields[key] = sampleFields[key];
        }
      }
      blocks.push(block);
      const layoutEntry = defaultLayoutFor(template, theme, block.id, block.kind);
      if (layoutEntry) layout[block.id] = layoutEntry;
    }
    return { blocks, layout };
  }

  function createDocument(template, themeId, { sample = false } = {}) {
    const theme = themeById(template, themeId);
    if (!theme) throw new Error(`未知主题：${themeId}`);
    const built = buildBlocks(template, theme, { sample });
    return {
      schemaVersion: 'create/2',
      documentId: newId('doc'),
      templateId: template.id,
      templateVersion: template.version,
      themeId: theme.id,
      revision: 0,
      blocks: built.blocks,
      layout: built.layout,
    };
  }

  function anchorSet(doc) {
    const set = new Set();
    if (doc && Array.isArray(doc.blocks)) {
      for (const block of doc.blocks) if (block && typeof block.id === 'string') set.add(`#${block.id}`);
    }
    return set;
  }

  function validateField(def, value, anchors, path, theme) {
    const errors = [];
    if (def.type === 'text') {
      if (typeof value !== 'string') return [`${path} 必须是文字`];
      if (def.maxLength && value.length > def.maxLength) errors.push(`${path} 超过 ${def.maxLength} 字`);
    } else if (def.type === 'href') {
      if (value === null) {
        if (def.nullable === false) errors.push(`${path} 不能为空`);
      } else if (typeof value !== 'string') {
        errors.push(`${path} 必须是链接文字或 null`);
      } else {
        if (value.trim() === '' && def.nullable === false) errors.push(`${path} 不能为空`);
        const err = hrefError(value, anchors);
        if (err) errors.push(`${path}：${err}`);
      }
    } else if (def.type === 'asset') {
      const options = Array.isArray(theme.assets) ? theme.assets : [];
      if (typeof value !== 'string' || !options.includes(value)) errors.push(`${path} 不是当前主题的画面选项`);
    } else if (def.type === 'list') {
      if (!Array.isArray(value)) return [`${path} 必须是数组`];
      if (def.maxItems && value.length > def.maxItems) errors.push(`${path} 最多 ${def.maxItems} 项`);
      const ids = new Set();
      value.forEach((item, index) => {
        errors.push(...validateItem(item, def.itemFields, anchors, `${path}[${index + 1}]`, ids, theme));
      });
    } else {
      errors.push(`${path} 使用了未知字段类型`);
    }
    return errors;
  }

  function validateItem(item, itemFields, anchors, path, ids, theme) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [`${path} 必须是对象`];
    const errors = [];
    const fields = itemFields || {};
    for (const key of Object.keys(item)) {
      if (!Object.prototype.hasOwnProperty.call(fields, key)) errors.push(`${path}.${key}：未知字段`);
    }
    for (const [key, def] of Object.entries(fields)) {
      const value = item[key];
      const label = `${path}.${key}`;
      if (def.type === 'id') {
        if (typeof value !== 'string' || !value.trim()) errors.push(`${label} 缺少 id`);
        else if (!ID_RE.test(value)) errors.push(`${label} 只允许英文字母、数字、连字符和下划线`);
        else if (ids.has(value)) errors.push(`${label} 条目 id 重复：${value}`);
        else ids.add(value);
      } else if (!Object.prototype.hasOwnProperty.call(item, key)) {
        errors.push(`${label} 缺少字段`);
      } else {
        errors.push(...validateField(def, value, anchors, label, theme));
      }
    }
    return errors;
  }

  function validateBlocks(doc, template, theme, anchors) {
    const errors = [];
    if (!Array.isArray(doc.blocks)) return ['blocks 必须是数组'];
    const seenIds = new Set();
    doc.blocks.forEach((block, index) => {
      const path = `blocks[${index + 1}]`;
      if (!block || typeof block !== 'object' || Array.isArray(block)) {
        errors.push(`${path} 必须是对象`);
        return;
      }
      for (const key of Object.keys(block)) {
        if (!['id', 'kind', 'fields'].includes(key)) errors.push(`${path}.${key}：未知字段`);
      }
      if (typeof block.id !== 'string' || !ID_RE.test(block.id)) {
        errors.push(`${path}.id 只允许 1–60 个英文字母、数字、连字符或下划线`);
      } else if (seenIds.has(block.id)) {
        errors.push(`${path}.id 与前面的区块重复：${block.id}`);
      } else {
        seenIds.add(block.id);
      }
      const def = block.kind && template.blocks[block.kind];
      if (!def) {
        errors.push(`${path}.kind 不是可用区块：${block.kind}`);
        return;
      }
      if (!block.fields || typeof block.fields !== 'object' || Array.isArray(block.fields)) {
        errors.push(`${path}.fields 必须是对象`);
        return;
      }
      for (const key of Object.keys(block.fields)) {
        if (!Object.prototype.hasOwnProperty.call(def.fields, key)) {
          errors.push(`${block.id || path}：未知字段 ${key}`);
        }
      }
      for (const [name, fieldDef] of Object.entries(def.fields)) {
        if (!Object.prototype.hasOwnProperty.call(block.fields, name)) {
          errors.push(`${block.id || path}.${name}：缺少字段`);
          continue;
        }
        errors.push(...validateField(fieldDef, block.fields[name], anchors, `${block.id || path}.${name}`, theme));
      }
    });
    return errors;
  }

  function validateLayout(doc, template) {
    const errors = [];
    if (!doc.layout || typeof doc.layout !== 'object' || Array.isArray(doc.layout)) return ['缺少 layout'];
    const blocksById = new Map((Array.isArray(doc.blocks) ? doc.blocks : []).filter(block => block && typeof block === 'object').map(block => [block.id, block]));
    for (const [blockId, entry] of Object.entries(doc.layout)) {
      const block = blocksById.get(blockId);
      const def = block ? template.blocks[block.kind] : null;
      if (!def || !def.layout) {
        errors.push(`layout.${blockId}：此区块没有可调布局`);
        continue;
      }
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        errors.push(`layout.${blockId} 必须是对象`);
        continue;
      }
      const cfg = def.layout;
      if (cfg.type === 'split') {
        for (const key of Object.keys(entry)) if (key !== 'ratio') errors.push(`layout.${blockId}.${key}：未知字段`);
        const ratio = entry.ratio;
        if (typeof ratio !== 'number' || !Number.isFinite(ratio) || ratio < cfg.minFirstRatio || ratio > cfg.maxFirstRatio) {
          errors.push(`layout.${blockId}.ratio 必须在 ${cfg.minFirstRatio}–${cfg.maxFirstRatio} 之间`);
        }
      } else if (cfg.type === 'media') {
        for (const key of Object.keys(entry)) if (key !== 'aspect' && key !== 'spacing') errors.push(`layout.${blockId}.${key}：未知字段`);
        if (!cfg.aspects.includes(entry.aspect)) errors.push(`layout.${blockId}.aspect 必须为 ${cfg.aspects.join(' / ')}`);
        if (!cfg.spacings.includes(entry.spacing)) errors.push(`layout.${blockId}.spacing 必须为 ${cfg.spacings.join(' / ')}`);
      } else {
        for (const key of Object.keys(entry)) if (key !== 'columns') errors.push(`layout.${blockId}.${key}：未知字段`);
        if (!Number.isInteger(entry.columns) || !cfg.desktopColumns.includes(entry.columns)) {
          errors.push(`layout.${blockId}.columns 必须为 ${cfg.desktopColumns.join(' 或 ')}`);
        }
      }
    }
    return errors;
  }

  function validateDocument(doc, template) {
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { ok: false, errors: ['文档必须是 JSON 对象'] };
    const errors = [];
    if (doc.schemaVersion !== 'create/2') errors.push('schemaVersion 必须为 "create/2"');
    if (typeof doc.documentId !== 'string' || !doc.documentId.trim()) errors.push('缺少 documentId');
    if (doc.templateId !== template.id) errors.push(`templateId 必须为 ${template.id}`);
    if (doc.templateVersion !== template.version) errors.push(`templateVersion 必须为 ${template.version}`);
    if (!Number.isInteger(doc.revision) || doc.revision < 0) errors.push('revision 必须是非负整数');
    const theme = themeById(template, doc.themeId);
    if (!theme) {
      errors.push(`themeId 不是当前模板的主题：${doc.themeId}`);
      return { ok: false, errors };
    }
    const anchors = anchorSet(doc);
    errors.push(...validateBlocks(doc, template, theme, anchors));
    errors.push(...validateLayout(doc, template));
    return { ok: errors.length === 0, errors };
  }

  function completenessErrors(doc, template) {
    const structural = validateDocument(doc, template);
    if (!structural.ok) return structural.errors;
    const theme = themeById(template, doc.themeId);
    const anchors = anchorSet(doc);
    const errors = [];
    let h1Count = 0;
    for (const block of doc.blocks) {
      const def = template.blocks[block.kind];
      if (def.heading === 1) h1Count += 1;
      const name = def.label || block.kind;
      for (const [fieldName, fieldDef] of Object.entries(def.fields)) {
        const value = block.fields[fieldName];
        if (fieldDef.type === 'text' && fieldDef.required && String(value).trim() === '') {
          errors.push(`「${name}」缺少必填：${fieldDef.label}`);
        }
        if (fieldDef.type === 'list') {
          if (fieldDef.minItems && value.length < fieldDef.minItems) {
            errors.push(`「${name} · ${fieldDef.label}」至少需要 ${fieldDef.minItems} 项`);
          }
          value.forEach((item, index) => {
            for (const [key, itemDef] of Object.entries(fieldDef.itemFields || {})) {
              if (itemDef.type === 'text' && itemDef.required && String(item[key] || '').trim() === '') {
                errors.push(`「${name} · ${fieldDef.label} ${index + 1}」缺少必填：${itemDef.label}`);
              }
              if (itemDef.type === 'href') {
                const err = hrefError(item[key], anchors);
                if (err) errors.push(`「${name} · ${fieldDef.label} ${index + 1}」${itemDef.label}：${err}`);
              }
            }
          });
        }
        if (fieldDef.type === 'href') {
          const err = hrefError(value, anchors);
          if (err) errors.push(`「${name}」${fieldDef.label}：${err}`);
        }
      }
    }
    if (h1Count === 0) errors.push('页面需要一个主标题区块（图文分栏或满屏封面）');
    if (h1Count > 1) errors.push(`页面只能有一个主标题区块（当前有 ${h1Count} 个，请删除多余的首屏）`);
    return errors;
  }

  function pageConfig(template) {
    return template.defaultConfig.page;
  }

  function splitConfig(template, block) {
    const def = blockDef(template, block);
    return def && def.layout && def.layout.type === 'split' ? def.layout : null;
  }

  function splitColumns(config, page, widthPx) {
    const padEntry = activeBreakpoint(page.paddingInlineByWidth, widthPx) || { paddingPx: 0 };
    const available = Math.min(widthPx - 2 * padEntry.paddingPx, page.maxWidthPx) - config.gapPx;
    const min = Math.max(config.minFirstRatio * available, config.minFirstWidthPx);
    const max = Math.min(config.maxFirstRatio * available, available - config.minSecondWidthPx);
    return widthPx >= config.minWidthPx && min <= max ? 2 : 1;
  }

  function splitMetrics(ratio, viewportWidth, template, block) {
    const config = splitConfig(template, block);
    const page = pageConfig(template);
    const padEntry = activeBreakpoint(page.paddingInlineByWidth, viewportWidth) || { paddingPx: 0 };
    const content = Math.max(0, Math.min(viewportWidth - 2 * padEntry.paddingPx, page.maxWidthPx));
    if (!config) return { stacked: true, viewportWidth, content, columns: 1 };
    if (viewportWidth < config.minWidthPx) return { stacked: true, viewportWidth, content, columns: 1 };
    const W = Math.max(0, content - config.gapPx);
    const minLeft = Math.max(config.minFirstRatio * W, config.minFirstWidthPx);
    const maxLeft = Math.min(config.maxFirstRatio * W, W - config.minSecondWidthPx);
    if (minLeft > maxLeft) return { stacked: true, viewportWidth, content, W, minLeft, maxLeft, columns: 1 };
    const left = clamp(ratio * W, minLeft, maxLeft);
    return {
      stacked: false,
      viewportWidth,
      content,
      W,
      left,
      right: W - left,
      minLeft,
      maxLeft,
      minPct: (minLeft / W) * 100,
      maxPct: (maxLeft / W) * 100,
      columns: 2,
    };
  }

  function gridColumns(template, block, layoutEntry, widthPx) {
    const def = blockDef(template, block);
    if (!def || !def.layout || def.layout.type !== 'grid') return 1;
    const active = activeBreakpoint(def.layout.breakpoints, widthPx) || { columns: [1] };
    const allowed = Array.isArray(active.columns) ? active.columns : [1];
    const chosen = layoutEntry && layoutEntry.columns;
    if (allowed.includes(chosen)) return chosen;
    const fallback = def.layout.defaultColumns;
    if (allowed.includes(fallback)) return fallback;
    return allowed[allowed.length - 1];
  }

  function layoutForBlock(template, doc, block, widthPx) {
    const def = blockDef(template, block);
    if (!def || !def.layout) return null;
    const entry = doc && doc.layout ? doc.layout[block.id] : undefined;
    if (def.layout.type === 'split') {
      const ratio = entry && typeof entry.ratio === 'number' ? entry.ratio : def.layout.defaultRatio;
      return {
        type: 'split',
        columns: splitColumns(def.layout, pageConfig(template), widthPx),
        ratio,
      };
    }
    if (def.layout.type === 'media') {
      const aspect = entry && def.layout.aspects.includes(entry.aspect) ? entry.aspect : def.layout.defaultAspect;
      const spacing = entry && def.layout.spacings.includes(entry.spacing) ? entry.spacing : def.layout.defaultSpacing;
      return { type: 'media', aspect, spacing };
    }
    return { type: 'grid', columns: gridColumns(template, block, entry, widthPx) };
  }

  function clampRatio(ratio, config) {
    return Math.round(clamp(ratio, config.minFirstRatio, config.maxFirstRatio) * 1000) / 1000;
  }

  function layoutEntryFor(template, theme, block) {
    return defaultLayoutFor(template, theme, block.id, block.kind);
  }

  M.clone = clone;
  M.clamp = clamp;
  M.newId = newId;
  M.isEmail = isEmail;
  M.activeBreakpoint = activeBreakpoint;
  M.hrefError = hrefError;
  M.safeHref = safeHref;
  M.themeById = themeById;
  M.blockDef = blockDef;
  M.blankFields = blankFields;
  M.blankItem = blankItem;
  M.instantiateBlock = instantiateBlock;
  M.buildBlocks = buildBlocks;
  M.createDocument = createDocument;
  M.anchorSet = anchorSet;
  M.validateDocument = validateDocument;
  M.completenessErrors = completenessErrors;
  M.splitConfig = splitConfig;
  M.splitColumns = splitColumns;
  M.splitMetrics = splitMetrics;
  M.gridColumns = gridColumns;
  M.layoutForBlock = layoutForBlock;
  M.clampRatio = clampRatio;
  M.layoutEntryFor = layoutEntryFor;
})();
