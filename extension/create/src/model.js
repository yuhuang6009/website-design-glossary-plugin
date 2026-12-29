(() => {
  const M = (globalThis.__DTL_CREATE_MODEL = {});
  const clone = value => JSON.parse(JSON.stringify(value));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  let seq = 0;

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

  function anchorSet(template) {
    return new Set(template.blockOrder.map(id => `#${id}`));
  }

  function hrefError(href, anchors) {
    if (href === null || href === undefined || href === '') return '';
    const value = String(href).trim();
    if (/^#[A-Za-z0-9_-]+$/.test(value)) return anchors.has(value) ? '' : '锚点目标不存在；请填 #区块 ID';
    if (/^https:\/\//i.test(value)) {
      try {
        const url = new URL(value);
        if (url.protocol === 'https:' && !url.username && !url.password) return '';
      } catch {
        /* fall through */
      }
      return '请输入有效的 https:// 链接或 #区块';
    }
    return '请输入 https:// 链接、#区块，或留空';
  }

  function safeHref(href, anchors) {
    return hrefError(href, anchors) === '' && href !== null && href !== undefined && String(href).trim() !== ''
      ? String(href).trim()
      : null;
  }

  function defaultDocument(template) {
    const blocks = {};
    for (const id of template.blockOrder) {
      blocks[id] = { fields: clone(template.blocks[id].defaults) };
    }
    return {
      schemaVersion: 'create/1',
      documentId: newId('doc'),
      templateId: template.id,
      templateVersion: template.version,
      revision: 0,
      blocks,
      layout: clone(template.defaultConfig.layout),
    };
  }

  function validateHrefField(def, value, anchors, label) {
    if (value === null || value === undefined) return def.nullable === true ? '' : `${label} 不能为空`;
    if (typeof value !== 'string') return `${label} 必须是链接文字或 null`;
    if (value.trim() === '') return def.nullable === true ? '' : `${label} 不能为空`;
    const err = hrefError(value, anchors);
    return err ? `${label}：${err}` : '';
  }

  function validateItem(item, itemFields, anchors, path, ids) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [`${path} 必须是对象`];
    const errors = [];
    const allowed = Object.keys(itemFields || {});
    for (const key of Object.keys(item)) {
      if (!allowed.includes(key)) errors.push(`${path}.${key}：未知字段`);
    }
    for (const [key, def] of Object.entries(itemFields || {})) {
      const value = item[key];
      const label = `${path}.${key}`;
      if (def.type === 'id') {
        if (typeof value !== 'string' || !value.trim()) errors.push(`${label} 缺少 id`);
        else if (ids.has(value)) errors.push(`${label} 条目 id 重复：${value}`);
        else ids.add(value);
      } else if (def.type === 'text') {
        if (typeof value !== 'string') errors.push(`${label} 必须是文字`);
        else if (def.required && !value.trim()) errors.push(`${label} 不能为空`);
        else if (def.maxLength && value.length > def.maxLength) errors.push(`${label} 超过 ${def.maxLength} 字`);
      } else if (def.type === 'href') {
        const err = validateHrefField(def, value, anchors, label);
        if (err) errors.push(err);
      }
    }
    return errors;
  }

  function validateField(def, value, anchors, path) {
    const errors = [];
    if (def.type === 'text') {
      if (typeof value !== 'string') return [`${path} 必须是文字`];
      if (def.required && !value.trim()) errors.push(`${path} 不能为空`);
      if (def.maxLength && value.length > def.maxLength) errors.push(`${path} 超过 ${def.maxLength} 字`);
    } else if (def.type === 'href') {
      const err = validateHrefField(def, value, anchors, path);
      if (err) errors.push(err);
    } else if (def.type === 'asset') {
      const options = Array.isArray(def.options) ? def.options : [];
      if (typeof value !== 'string' || !options.includes(value)) errors.push(`${path} 不是模板内素材`);
    } else if (def.type === 'list') {
      if (!Array.isArray(value)) return [`${path} 必须是数组`];
      if (def.maxItems && value.length > def.maxItems) errors.push(`${path} 最多 ${def.maxItems} 项`);
      const ids = new Set();
      value.forEach((item, index) => {
        errors.push(...validateItem(item, def.itemFields, anchors, `${path}[${index + 1}]`, ids));
      });
    }
    return errors;
  }

  function validateBlocks(doc, template, anchors) {
    const errors = [];
    if (!doc.blocks || typeof doc.blocks !== 'object' || Array.isArray(doc.blocks)) return ['blocks 必须是对象'];
    const expected = template.blockOrder;
    for (const key of Object.keys(doc.blocks)) {
      if (!expected.includes(key)) errors.push(`未知区块：${key}`);
    }
    for (const blockId of expected) {
      const block = template.blocks[blockId];
      const data = doc.blocks[blockId];
      if (!data || typeof data !== 'object' || !data.fields || typeof data.fields !== 'object' || Array.isArray(data.fields)) {
        errors.push(`${blockId}：缺少 fields`);
        continue;
      }
      for (const key of Object.keys(data.fields)) {
        if (!block.fields[key]) errors.push(`${blockId}：未知字段 ${key}`);
      }
      for (const [fieldName, def] of Object.entries(block.fields)) {
        if (!Object.prototype.hasOwnProperty.call(data.fields, fieldName)) {
          errors.push(`${blockId}.${fieldName}：缺少字段`);
          continue;
        }
        errors.push(...validateField(def, data.fields[fieldName], anchors, `${blockId}.${fieldName}`));
      }
    }
    return errors;
  }

  function layoutAllowedDesktopColumns(template) {
    const group = template.layoutGroups && template.layoutGroups['work-grid'];
    if (!group || !Array.isArray(group.breakpoints) || !group.breakpoints.length) return [2, 3];
    const last = group.breakpoints[group.breakpoints.length - 1];
    return Array.isArray(last.columns) ? last.columns.filter(n => n >= 2) : [2, 3];
  }

  function validateLayout(doc, template) {
    const errors = [];
    const layout = doc.layout;
    if (!layout || typeof layout !== 'object' || Array.isArray(layout)) return ['缺少 layout'];
    for (const key of Object.keys(layout)) {
      if (!['ratios', 'desktopWorkColumns'].includes(key)) errors.push(`未知布局字段：${key}`);
    }
    const splitGroups = Object.entries(template.layoutGroups || {}).filter(([, g]) => g.type === 'split');
    if (!layout.ratios || typeof layout.ratios !== 'object' || Array.isArray(layout.ratios)) {
      errors.push('缺少 layout.ratios');
    } else {
      for (const key of Object.keys(layout.ratios)) {
        if (!splitGroups.some(([id]) => id === key)) errors.push(`未知布局比例：${key}`);
      }
      for (const [groupId, group] of splitGroups) {
        const ratio = layout.ratios[groupId];
        if (typeof ratio !== 'number' || !Number.isFinite(ratio) || ratio < group.minFirstRatio || ratio > group.maxFirstRatio) {
          errors.push(`layout.ratios.${groupId} 必须在 ${group.minFirstRatio}–${group.maxFirstRatio} 之间`);
        }
      }
    }
    const allowedCols = layoutAllowedDesktopColumns(template);
    if (!allowedCols.includes(layout.desktopWorkColumns)) {
      errors.push(`layout.desktopWorkColumns 必须为 ${allowedCols.join(' 或 ')}`);
    }
    return errors;
  }

  function validateDocument(doc, template) {
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { ok: false, errors: ['文档必须是 JSON 对象'] };
    const errors = [];
    if (doc.schemaVersion !== 'create/1') errors.push('schemaVersion 必须为 "create/1"');
    if (typeof doc.documentId !== 'string' || !doc.documentId.trim()) errors.push('缺少 documentId');
    if (doc.templateId !== template.id) errors.push(`templateId 必须为 ${template.id}`);
    if (doc.templateVersion !== template.version) errors.push(`templateVersion 必须为 ${template.version}`);
    if (!Number.isInteger(doc.revision) || doc.revision < 0) errors.push('revision 必须是非负整数');
    errors.push(...validateBlocks(doc, template, anchorSet(template)));
    errors.push(...validateLayout(doc, template));
    return { ok: errors.length === 0, errors };
  }

  function heroGroup(template) {
    return (template.layoutGroups && template.layoutGroups['hero-split']) || null;
  }

  function heroMetrics(ratio, viewportWidth, template) {
    const group = heroGroup(template);
    const page = template.defaultConfig.page;
    const padEntry = activeBreakpoint(page.paddingInlineByWidth, viewportWidth) || { paddingPx: 0 };
    const content = Math.max(0, Math.min(viewportWidth - 2 * padEntry.paddingPx, page.maxWidthPx));
    if (!group || viewportWidth < group.minWidthPx) return { stacked: true, viewportWidth, content, columns: 1 };
    const W = Math.max(0, content - group.gapPx);
    const minLeft = Math.max(group.minFirstRatio * W, group.minFirstWidthPx);
    const maxLeft = Math.min(group.maxFirstRatio * W, W - group.minSecondWidthPx);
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

  function splitColumns(group, page, widthPx) {
    const padEntry = activeBreakpoint(page.paddingInlineByWidth, widthPx) || { paddingPx: 0 };
    const available = Math.min(widthPx - 2 * padEntry.paddingPx, page.maxWidthPx) - group.gapPx;
    const min = Math.max(group.minFirstRatio * available, group.minFirstWidthPx);
    const max = Math.min(group.maxFirstRatio * available, available - group.minSecondWidthPx);
    return widthPx >= group.minWidthPx && min <= max ? 2 : 1;
  }

  function layoutForBlock(template, doc, blockId, widthPx) {
    const groups = template.layoutGroups || {};
    for (const [groupId, group] of Object.entries(groups)) {
      if (!Array.isArray(group.blockIds) || !group.blockIds.includes(blockId)) continue;
      if (group.type === 'split') {
        return { group: groupId, columns: splitColumns(group, template.defaultConfig.page, widthPx) };
      }
      if (group.type === 'grid') {
        const active = activeBreakpoint(group.breakpoints, widthPx) || { columns: [1] };
        const allowed = Array.isArray(active.columns) ? active.columns : [1];
        const desktop =
          (doc && doc.layout && doc.layout.desktopWorkColumns) ||
          (template.defaultConfig.layout && template.defaultConfig.layout.desktopWorkColumns) ||
          3;
        const columns = allowed.includes(desktop) ? desktop : allowed.includes(2) ? 2 : allowed[0];
        return { group: groupId, columns };
      }
    }
    return null;
  }

  function clampRatio(ratio, group) {
    return Math.round(clamp(ratio, group.minFirstRatio, group.maxFirstRatio) * 1000) / 1000;
  }

  function defaultRatio(template) {
    const group = heroGroup(template);
    const fromConfig = template.defaultConfig.layout && template.defaultConfig.layout.ratios && template.defaultConfig.layout.ratios['hero-split'];
    return typeof fromConfig === 'number' ? fromConfig : group ? (group.minFirstRatio + group.maxFirstRatio) / 2 : 0.6;
  }

  M.clone = clone;
  M.clamp = clamp;
  M.newId = newId;
  M.activeBreakpoint = activeBreakpoint;
  M.anchorSet = anchorSet;
  M.hrefError = hrefError;
  M.safeHref = safeHref;
  M.defaultDocument = defaultDocument;
  M.validateDocument = validateDocument;
  M.heroGroup = heroGroup;
  M.heroMetrics = heroMetrics;
  M.splitColumns = splitColumns;
  M.layoutForBlock = layoutForBlock;
  M.clampRatio = clampRatio;
  M.defaultRatio = defaultRatio;
})();
