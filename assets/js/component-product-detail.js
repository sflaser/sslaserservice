(function () {
  const cfg = window.CMS_CONFIG || {};
  const detailData = window.COMPONENT_PRODUCT_DETAILS || {};
  const params = new URLSearchParams(window.location.search);
  const prerenderedSlug = document.body.dataset.prerenderedProduct || '';
  const slugValues = params.getAll('slug');
  const slug = slugValues.length === 0 ? prerenderedSlug : (slugValues.length === 1 ? slugValues[0].trim() : '');
  const mismatchedPrerender = Boolean(prerenderedSlug) && (slugValues.length > 1 || (slugValues.length === 1 && slug !== prerenderedSlug));
  const hasPrerenderedProduct = prerenderedSlug === slug && !mismatchedPrerender;

  const stateEl = document.getElementById('product-detail-state');
  const titleEl = document.getElementById('product-title');
  const categoryEl = document.getElementById('product-category');
  const summaryEl = document.getElementById('product-summary');
  const imageEl = document.getElementById('product-image');
  const imageWrapEl = document.getElementById('product-image-wrap');
  const actionsEl = document.getElementById('product-actions');
  const featuresEl = document.getElementById('product-features');
  const applicationsEl = document.getElementById('product-applications');
  const specsEl = document.getElementById('product-specs');
  const sourceEl = document.getElementById('product-source-note');

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function setState(message, isError) {
    if (!stateEl) return;
    stateEl.textContent = message || '';
    stateEl.classList.toggle('is-error', Boolean(isError));
    stateEl.hidden = !message;
  }

  function upsertMeta(selector, attributes, content) {
    let element = document.head.querySelector(selector);
    if (!element) {
      element = document.createElement('meta');
      Object.keys(attributes).forEach(function (name) {
        element.setAttribute(name, attributes[name]);
      });
      document.head.appendChild(element);
    }
    element.setAttribute('content', content);
  }

  function buildPageTitle(value) {
    const suffix = ' | skyfirelaser';
    const label = String(value || 'Component product').replace(/\s+/g, ' ').trim();
    const available = 65 - suffix.length;
    const shortened = label.length > available
      ? label.slice(0, available).replace(/\s+\S*$/, '').trim()
      : label;
    return `${shortened}${suffix}`;
  }

  function buildDescription(value) {
    const normalized = String(value || '').replace(/\s+/g, ' ').trim();
    if (normalized.length <= 160) return normalized;
    return `${normalized.slice(0, 157).replace(/\s+\S*$/, '').replace(/[,:;\s]+$/, '')}…`;
  }

  function updateSearchMetadata(product, detail, name, overview, category) {
    const canonicalUrl = new URL(`/components/product.html?slug=${encodeURIComponent(slug)}`, window.location.origin).href;
    const description = buildDescription(product?.short_description || overview || `Specifications and RFQ details for ${name}.`);
    const imageUrl = product?.image_url
      ? new URL(resolveOptimizedImageUrl(product.image_url), window.location.origin).href
      : '';
    const canonical = document.head.querySelector('link[rel="canonical"]');

    if (canonical) canonical.href = canonicalUrl;
    upsertMeta('meta[name="robots"]', { name: 'robots' }, 'index,follow,max-image-preview:large,max-snippet:-1');
    upsertMeta('meta[name="description"]', { name: 'description' }, description);
    upsertMeta('meta[property="og:title"]', { property: 'og:title' }, `${name} | skyfirelaser`);
    upsertMeta('meta[property="og:description"]', { property: 'og:description' }, description);
    upsertMeta('meta[property="og:type"]', { property: 'og:type' }, 'product');
    upsertMeta('meta[property="og:url"]', { property: 'og:url' }, canonicalUrl);
    upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card' }, imageUrl ? 'summary_large_image' : 'summary');
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, `${name} | skyfirelaser`);
    upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, description);

    if (imageUrl) {
      upsertMeta('meta[property="og:image"]', { property: 'og:image' }, imageUrl);
      upsertMeta('meta[property="og:image:alt"]', { property: 'og:image:alt' }, name);
      upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image' }, imageUrl);
      upsertMeta('meta[name="twitter:image:alt"]', { name: 'twitter:image:alt' }, name);
    }

    let structuredData = document.getElementById('product-structured-data');
    if (!structuredData) {
      structuredData = document.createElement('script');
      structuredData.id = 'product-structured-data';
      structuredData.type = 'application/ld+json';
      document.head.appendChild(structuredData);
    }

    structuredData.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${canonicalUrl}#webpage`,
          name,
          description,
          url: canonicalUrl,
          isPartOf: { '@id': `${window.location.origin}/#website` },
          primaryImageOfPage: imageUrl || undefined,
        },
        {
          '@type': 'BreadcrumbList',
          '@id': `${canonicalUrl}#breadcrumb`,
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${window.location.origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Components', item: `${window.location.origin}/components/` },
            { '@type': 'ListItem', position: 3, name, item: canonicalUrl },
          ],
        },
      ],
    });
  }

  function quoteHref(productName) {
    const inquiryBrand = 'skyfirelaser';
    const inquiryEmail = String(cfg.inquiryEmail || 'sales3@sflaser.net').trim();
    const productUrl = window.location.href;
    const subject = encodeURIComponent(`Quote request: ${productName}`);
    const body = encodeURIComponent(
      [
        `Hello ${inquiryBrand} team,`,
        '',
        `I would like to request pricing and availability for ${productName}.`,
        `Product page: ${productUrl}`,
        '',
        'Please send pricing, lead time, and any configuration details needed for quotation.',
        '',
        'Quantity:',
        'Application:',
        'Company:',
        '',
        'Thank you.',
      ].join('\n')
    );

    return `mailto:${inquiryEmail}?subject=${subject}&body=${body}`;
  }

  function resolveOptimizedImageUrl(url) {
    const value = String(url || '').trim();
    const imageOverrides = {
      '/images/products/passive-components/pump-signal-combiner.png':
        '/images/products/passive-components/pump-signal-combiner-skyfire-retouched.png',
      '/images/products/passive-components/pm-pump-signal-combiner.png':
        '/images/products/passive-components/pm-pump-signal-combiner-skyfire-retouched.png',
      '/images/products/passive-components/20w-inline-isolator.png':
        '/images/products/passive-components/20w-inline-isolator-skyfire-retouched.png',
      '/images/products/passive-components/1w-inline-isolator.png':
        '/images/products/passive-components/1w-inline-isolator-skyfire-retouched.png',
    };

    return imageOverrides[value] || value;
  }

  async function fetchProduct(slugValue) {
    const supabaseUrl = String(cfg.supabaseUrl || '').replace(/\/+$/, '');
    const supabaseAnonKey = cfg.supabaseAnonKey || '';

    if (!supabaseUrl || !supabaseAnonKey || !slugValue) {
      return null;
    }

    const query = [
      'products?select=id,name,slug,short_description,description,price_cents,currency,image_url,purchase_url,brochure_url,status,published_at',
      `slug=eq.${encodeURIComponent(slugValue)}`,
      'status=eq.published',
      'limit=1',
    ].join('&');

    const res = await fetch(`${supabaseUrl}/rest/v1/${query}`, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
        Accept: 'application/json',
      },
    });

    if (!res.ok) {
      throw new Error('Product details could not be loaded.');
    }

    const rows = await res.json();
    return rows[0] || null;
  }

  function renderList(el, items) {
    if (!el) return;
    const safeItems = Array.isArray(items) ? items.filter(Boolean) : [];
    el.innerHTML = safeItems.length
      ? safeItems.map((item) => `<li>${escapeHtml(item)}</li>`).join('')
      : '<li>Send the product name and application context for technical review.</li>';
  }

  function renderTable(table) {
    const columns = Array.isArray(table.columns) ? table.columns : [];
    const rows = Array.isArray(table.rows) ? table.rows : [];

    return `
      <article class="spec-block">
        <h3>${escapeHtml(table.title || 'Specifications')}</h3>
        <div class="spec-table-wrap">
          <table class="spec-table">
            <thead>
              <tr>${columns.map((column) => `<th>${escapeHtml(column)}</th>`).join('')}</tr>
            </thead>
            <tbody>
              ${rows.map((row) => `
                <tr>${columns.map((_, index) => `<td>${escapeHtml(row[index] || '')}</td>`).join('')}</tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </article>
    `;
  }

  function render(product, detail) {
    const name = product?.name || detail?.title || 'Component product';
    const overview = detail?.overview || product?.description || product?.short_description || '';
    const category = detail?.category || 'Component details';

    document.title = buildPageTitle(name);
    updateSearchMetadata(product, detail, name, overview, category);
    titleEl.textContent = name;
    categoryEl.textContent = category;
    summaryEl.textContent = overview;

    if (product?.image_url) {
      imageEl.src = resolveOptimizedImageUrl(product.image_url);
      imageEl.alt = name;
      imageWrapEl.hidden = false;
    } else {
      imageWrapEl.hidden = true;
    }

    const brochureAction = product?.brochure_url
      ? `<a class="btn btn-outline" href="${escapeHtml(product.brochure_url)}" target="_blank" rel="noopener">Download Brochure</a>`
      : '';

    const formUrl = `/?${new URLSearchParams({ inquiry_type: 'components', model: name, source_page: '/components/product.html' })}#contact`;
    document.querySelectorAll('a[data-component-rfq]').forEach((link) => { link.href = formUrl; });
    actionsEl.innerHTML = `
      <a class="btn btn-primary" data-component-rfq href="${escapeHtml(formUrl)}">Request a quote</a>
      <a class="btn btn-outline" href="${escapeHtml(quoteHref(name))}">Email sales</a>
      ${brochureAction}
      <a class="btn btn-outline" href="/components/#product-catalog">Back to Components</a>
    `;

    renderList(featuresEl, detail?.features);
    renderList(applicationsEl, detail?.applications);

    const tables = Array.isArray(detail?.tables) ? detail.tables : [];
    specsEl.innerHTML = tables.length
      ? tables.map(renderTable).join('')
      : '<p class="detail-muted">Send the product name and application context for a configuration review.</p>';

    sourceEl.textContent = 'Specifications are organized from the product documentation and should be confirmed during quotation.';
    setState('');
  }

  // The catalog can contain newly published products outside the build snapshot.
  // Only replace the loading view after the live lookup is resolved or fails.
  function showUnavailable(retryable = false) {
    const heading = retryable ? 'Product details could not load' : 'Component not found';
    document.title = heading + ' | skyfirelaser';
    upsertMeta('meta[name="robots"]', { name: 'robots' }, 'noindex,follow');
    setState('');
    titleEl.textContent = heading;
    categoryEl.textContent = 'Components';
    summaryEl.textContent = retryable
      ? 'Try refreshing this page, or send the part number and a label photo so we can help identify it.'
      : 'Browse the catalog or send a part number or label photo so we can help identify the component.';
    const contact = '/?inquiry_type=components&source_page=%2Fcomponents%2Fproduct.html#contact';
    document.querySelectorAll('a[data-component-rfq]').forEach((link) => { link.href = contact; });
    actionsEl.innerHTML = `<a class="btn btn-primary" href="/components/#product-catalog">Browse components</a>
      <a class="btn btn-outline" data-component-rfq href="${escapeHtml(contact)}">Ask about a component</a>`;
    document.querySelectorAll('.product-detail-visual, .product-detail-hero ~ section, #product-structured-data').forEach((el) => el.remove());
  }

  document.addEventListener('click', (event) => {
    if (!event.target.closest?.('a[data-component-rfq]')) return;
    window.skyfireTrackEvent?.('rfq_cta_click', { form_name: 'rfq', inquiry_type: 'components' });
  });

  document.addEventListener('DOMContentLoaded', async function () {
    if (mismatchedPrerender || !slug) return showUnavailable();

    try {
      if (!hasPrerenderedProduct) setState('Loading product details...');
      const [product] = await Promise.all([fetchProduct(slug)]);
      const detail = detailData[slug] || null;

      if (!product && !detail) {
        showUnavailable();
        return;
      }

      render(product, detail || {});
    } catch (err) {
      // Preserve the complete, verified build snapshot during a temporary API outage.
      if (hasPrerenderedProduct) return;
      const detail = detailData[slug] || null;
      if (detail) {
        render(null, detail);
        return;
      }

      showUnavailable(true);
    }
  });
})();
