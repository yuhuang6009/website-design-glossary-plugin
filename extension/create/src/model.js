(() => {
  const M = (globalThis.__DTL_CREATE_MODEL = {});
  const clone = value => JSON.parse(JSON.stringify(value));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  let seq = 0;

  function newId(prefix = 'doc') {
    seq += 1;
    return `${prefix}-${Date.now().toString(36)}-${seq.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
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

  function validateItem(item, itemFields, anchors, requireId) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return '条目必须是对象';
    if (requireId && (typeof item.id !== 'string' || !item.id.trim())) return '缺少条目 id';
    for (const [key, def] of Object.entries(itemFields)) {
      const value = item[key];
      if (def.kind === 'href') {
        const err = hrefError(value, anchors);
        if (err) return `${def.label || key}：${err}`;
        continue;
      }
      if (typeof value !== 'string') return `${def.label || key} 必须是文字`;
      if (def.required && !value.trim()) return `${def.label || key} 不能为空`;
      if (def.maxLength && value.length > def.maxLength) return `${def.label || key} 超过 ${def.maxLength} 字`;
    }
    return '';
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
        const value = data.fields[fieldName];
        const label = `${blockId}.${fieldName}`;
        if (def.type === 'text' || def.type === 'textarea') {
          if (typeof value !== 'string') {
            errors.push(`${label} 必须是文字`);
            continue;
          }
          if (def.required && !value.trim()) errors.push(`${label} 不能为空`);
          if (def.maxLength && value.length > def.maxLength) errors.push(`${label} 超过 ${def.maxLength} 字`);
        } else if (def.type === 'anchor') {
          if (typeof value !== 'string' || !anchors.has(value)) errors.push(`${label} 必须指向存在的区块锚点`);
        } else if (def.type === 'asset') {
          if (typeof value !== 'string' || !template.assets || !template.assets[value]) errors.push(`${label} 不是模板内素材`);
        } else if (def.type === 'links' || def.type === 'workItems' || def.type === 'nowItems') {
          if (!Array.isArray(value)) {
            errors.push(`${label} 必须是数组`);
            continue;
          }
          if (value.length > (def.maxItems || 0)) errors.push(`${label} 最多 ${def.maxItems} 项`);
          const requireId = def.type !== 'links';
          const ids = new Set();
          value.forEach((item, index) => {
            const err = validateItem(item, def.itemFields, anchors, requireId);
            if (err) errors.push(`${label}[${index + 1}]：${err}`);
            if (requireId && item && typeof item.id === 'string') {
              if (ids.has(item.id)) errors.push(`${label} 条目 id 重复：${item.id}`);
              ids.add(item.id);
            }
          });
        }
      }
    }
    return errors;
  }

  function validateDocument(doc, template) {
    const errors = [];
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { ok: false, errors: ['文档必须是 JSON 对象'] };
    if (doc.schemaVersion !== 'create/1') errors.push('schemaVersion 必须为 "create/1"');
    if (typeof doc.documentId !== 'string' || !doc.documentId.trim()) errors.push('缺少 documentId');
    if (doc.templateId !== template.id) errors.push(`templateId 必须为 ${template.id}`);
    if (doc.templateVersion !== template.version) errors.push(`templateVersion 必须为 ${template.version}`);
    if (!Number.isInteger(doc.revision) || doc.revision < 0) errors.push('revision 必须是非负整数');
    const anchors = anchorSet(template);
    errors.push(...validateBlocks(doc, template, anchors));
    if (!doc.layout || typeof doc.layout !== 'object' || Array.isArray(doc.layout)) {
      errors.push('缺少 layout');
    } else {
      const group = template.layoutGroups['hero-split'];
      if (group) {
        const ratio = doc.layout['hero-split'];
        if (typeof ratio !== 'number' || !Number.isFinite(ratio) || ratio < group.minRatio || ratio > group.maxRatio) {
          errors.push(`layout.hero-split 必须在 ${group.minRatio}–${group.maxRatio} 之间`);
        }
      }
      if ('workColumns' in template.defaultConfig.layout && ![2, 3].includes(doc.layout.workColumns)) {
        errors.push('layout.workColumns 必须为 2 或 3');
      }
      for (const key of Object.keys(doc.layout)) {
        if (!(key in template.defaultConfig.layout)) errors.push(`未知布局字段：${key}`);
      }
    }
    return { ok: errors.length === 0, errors };
  }

  function heroMetrics(ratioPct, viewportWidth, group) {
    const pad = viewportWidth >= 768 ? 24 : 16;
    const content = Math.max(0, Math.min(1120, viewportWidth - pad * 2));
    if (viewportWidth < group.minWidth) return { stacked: true, viewportWidth, content };
    const W = Math.max(0, content - group.gapPx);
    const minLeft = Math.max((group.minRatio / 100) * W, group.leftMinPx);
    const maxLeft = Math.min((group.maxRatio / 100) * W, W - group.rightMinPx);
    if (minLeft > maxLeft) return { stacked: true, viewportWidth, content, W, minLeft, maxLeft };
    const left = clamp((ratioPct / 100) * W, minLeft, maxLeft);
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
    };
  }

  function clampRatio(ratioPct, group) {
    return clamp(Math.round(ratioPct * 10) / 10, group.minRatio, group.maxRatio);
  }

  M.clone = clone;
  M.clamp = clamp;
  M.newId = newId;
  M.anchorSet = anchorSet;
  M.hrefError = hrefError;
  M.safeHref = safeHref;
  M.defaultDocument = defaultDocument;
  M.validateDocument = validateDocument;
  M.heroMetrics = heroMetrics;
  M.clampRatio = clampRatio;
})();
