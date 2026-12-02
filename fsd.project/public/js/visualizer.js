/**
 * CrumbCraft - 3D / 2D Layer Cake Interactive Visualizer
 * Dynamically renders custom cake tiers, shapes, frosting colors, piped messages,
 * cascading drips, edible photo sugar sheets, and luxury artisanal toppings.
 */

class CakeVisualizer {
  constructor(svgElementId) {
    this.svg = document.getElementById(svgElementId);
    this.state = {
      shape: 'round',
      weight: 2.5,
      tiers: 2,
      frostingColor: '#FFF9E6',
      frostingBorder: '#E0D7C6',
      flavorId: 'black-forest',
      flavorColor: '#3E2723',
      message: 'Happy Birthday Rahul',
      pipingColor: '#3E2723',
      pipingFont: 'cursive',
      photoDataUrl: null,
      addons: ['chocolate-drip'],
      isCutout: false,
      rotation: 0
    };
  }

  update(newState) {
    this.state = { ...this.state, ...newState };
    this.render();
  }

  setRotation(angle) {
    this.state.rotation = angle;
    this.render();
  }

  render() {
    if (!this.svg) return;

    const {
      shape,
      weight,
      tiers,
      frostingColor,
      frostingBorder,
      flavorColor,
      message,
      pipingColor,
      addons,
      photoDataUrl
    } = this.state;

    // Viewbox 0 0 400 360
    let svgContent = `
      <defs>
        <!-- Shadow filters -->
        <filter id="cakeDropShadow" x="-20%" y="-20%" width="150%" height="150%">
          <feDropShadow dx="0" dy="12" stdDeviation="10" flood-color="rgba(35,22,16,0.25)" />
        </filter>
        <filter id="icingGlow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="rgba(0,0,0,0.15)" />
        </filter>

        <!-- Cake side gradient -->
        <linearGradient id="sideGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${frostingBorder}" />
          <stop offset="25%" stop-color="${frostingColor}" />
          <stop offset="70%" stop-color="${frostingColor}" />
          <stop offset="100%" stop-color="${frostingBorder}" />
        </linearGradient>

        <!-- Stand Gradient -->
        <linearGradient id="standGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#C29E45" />
          <stop offset="35%" stop-color="#F5E4A8" />
          <stop offset="70%" stop-color="#DFC475" />
          <stop offset="100%" stop-color="#9C7826" />
        </linearGradient>

        <!-- Chocolate Drip Gradient -->
        <linearGradient id="dripGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#211007" />
          <stop offset="100%" stop-color="#3A1C0E" />
        </linearGradient>
      </defs>

      <!-- Pedestal Stand & Gold Cake Board -->
      <g id="pedestalGroup">
        <ellipse cx="200" cy="305" rx="145" ry="24" fill="rgba(35,22,16,0.18)" />
        <!-- Pedestal stem -->
        <path d="M 180,305 L 185,325 L 215,325 L 220,305 Z" fill="#8C6E2D" />
        <ellipse cx="200" cy="325" rx="45" ry="9" fill="#B38F3B" />
        <!-- Gold Cake Board -->
        <ellipse cx="200" cy="302" rx="135" ry="22" fill="url(#standGrad)" stroke="#B38F3B" stroke-width="2" />
        <ellipse cx="200" cy="300" rx="130" ry="20" fill="#FFFBF0" stroke="#DFCA85" stroke-width="1" />
      </g>
    `;

    // Render tiers based on configuration
    const activeTiers = (shape === 'tiered' || tiers >= 2) ? (tiers === 3 ? 3 : 2) : 1;

    if (activeTiers === 1) {
      // Single Layer Cake (Base at Y: 295, Height: 75)
      svgContent += this.renderTier(200, 295, 105, 34, 75, shape, frostingColor, frostingBorder);
      // Top Surface at Y: 220
      svgContent += this.renderTopSurface(200, 220, 105, 34, shape, frostingColor, frostingBorder);
      // Drip effect if selected
      if (addons.includes('chocolate-drip')) {
        svgContent += this.renderDrips(200, 220, 105, 34, shape);
      }
      // Top Decorations & Inscription
      svgContent += this.renderDecorations(200, 220, 105, 34, addons, photoDataUrl);
      svgContent += this.renderInscription(200, 220, message, pipingColor);

    } else if (activeTiers === 2) {
      // Tier 1 (Bottom): Base at Y: 295, Height: 55, Radius: 105
      svgContent += this.renderTier(200, 295, 105, 32, 55, shape, frostingColor, frostingBorder);
      svgContent += this.renderTopSurface(200, 240, 105, 32, shape, frostingColor, frostingBorder);
      if (addons.includes('chocolate-drip')) {
        svgContent += this.renderDrips(200, 240, 105, 32, shape);
      }

      // Tier 2 (Top): Base at Y: 240, Height: 50, Radius: 70
      svgContent += this.renderTier(200, 240, 70, 22, 50, shape, frostingColor, frostingBorder);
      svgContent += this.renderTopSurface(200, 190, 70, 22, shape, frostingColor, frostingBorder);
      if (addons.includes('chocolate-drip')) {
        svgContent += this.renderDrips(200, 190, 70, 22, shape);
      }

      // Top Decorations & Inscription
      svgContent += this.renderDecorations(200, 190, 70, 22, addons, photoDataUrl);
      svgContent += this.renderInscription(200, 190, message, pipingColor);

    } else {
      // Tier 1 (Bottom): Base at Y: 295, Height: 45, Radius: 110
      svgContent += this.renderTier(200, 295, 110, 32, 45, shape, frostingColor, frostingBorder);
      svgContent += this.renderTopSurface(200, 250, 110, 32, shape, frostingColor, frostingBorder);

      // Tier 2 (Middle): Base at Y: 250, Height: 45, Radius: 80
      svgContent += this.renderTier(200, 250, 80, 24, 45, shape, frostingColor, frostingBorder);
      svgContent += this.renderTopSurface(200, 205, 80, 24, shape, frostingColor, frostingBorder);

      // Tier 3 (Top): Base at Y: 205, Height: 45, Radius: 55
      svgContent += this.renderTier(200, 205, 55, 18, 45, shape, frostingColor, frostingBorder);
      svgContent += this.renderTopSurface(200, 160, 55, 18, shape, frostingColor, frostingBorder);
      if (addons.includes('chocolate-drip')) {
        svgContent += this.renderDrips(200, 160, 55, 18, shape);
      }

      // Top Decorations & Inscription
      svgContent += this.renderDecorations(200, 160, 55, 18, addons, photoDataUrl);
      svgContent += this.renderInscription(200, 160, message, pipingColor);
    }

    this.svg.innerHTML = svgContent;
  }

  renderTier(cx, baseY, rx, ry, height, shape, color, borderColor) {
    const topY = baseY - height;

    if (shape === 'square') {
      const w = rx * 1.6;
      const left = cx - w / 2;
      return `
        <g class="tier-cylinder">
          <path d="M ${left},${topY} L ${left + w},${topY} L ${left + w},${baseY} L ${left},${baseY} Z" fill="url(#sideGrad)" stroke="${borderColor}" stroke-width="1.5" />
          <path d="M ${left},${baseY} Q ${cx},${baseY + 12} ${left + w},${baseY}" stroke="${borderColor}" fill="none" stroke-width="1" />
        </g>
      `;
    }

    if (shape === 'heart') {
      return `
        <g class="tier-cylinder">
          <path d="M ${cx - rx},${topY} 
                   C ${cx - rx},${topY + ry * 2} ${cx},${baseY + ry} ${cx},${baseY + ry}
                   C ${cx},${baseY + ry} ${cx + rx},${topY + ry * 2} ${cx + rx},${topY}
                   L ${cx + rx},${baseY}
                   C ${cx + rx},${baseY + ry * 2} ${cx},${baseY + ry * 3} ${cx},${baseY + ry * 3}
                   C ${cx},${baseY + ry * 3} ${cx - rx},${baseY + ry * 2} ${cx - rx},${baseY}
                   Z" 
                fill="url(#sideGrad)" stroke="${borderColor}" stroke-width="1.5" />
        </g>
      `;
    }

    // Default Round
    return `
      <g class="tier-cylinder">
        <!-- Body of cylinder -->
        <path d="M ${cx - rx},${topY} 
                 L ${cx - rx},${baseY} 
                 A ${rx} ${ry} 0 0 0 ${cx + rx} ${baseY} 
                 L ${cx + rx},${topY} 
                 A ${rx} ${ry} 0 0 1 ${cx - rx} ${topY} Z" 
              fill="url(#sideGrad)" stroke="${borderColor}" stroke-width="1.2" />
        
        <!-- Subtle frosting texture lines -->
        <path d="M ${cx - rx + 4},${topY + height * 0.35} A ${rx - 4} ${ry - 2} 0 0 0 ${cx + rx - 4} ${topY + height * 0.35}" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="2" />
        <path d="M ${cx - rx + 6},${topY + height * 0.7} A ${rx - 6} ${ry - 3} 0 0 0 ${cx + rx - 6} ${topY + height * 0.7}" fill="none" stroke="rgba(0,0,0,0.06)" stroke-width="1.5" />
        
        <!-- Bottom pearls / rosettes border -->
        ${this.renderRosetteBorder(cx, baseY, rx, ry, color, borderColor)}
      </g>
    `;
  }

  renderTopSurface(cx, cy, rx, ry, shape, color, borderColor) {
    if (shape === 'square') {
      const w = rx * 1.6;
      const left = cx - w / 2;
      return `
        <rect x="${left}" y="${cy - ry}" width="${w}" height="${ry * 2}" rx="8" fill="${color}" stroke="${borderColor}" stroke-width="1.5" />
      `;
    }

    if (shape === 'heart') {
      return `
        <path d="M ${cx},${cy + ry} 
                 C ${cx - rx * 1.3},${cy - ry * 0.5} ${cx - rx * 0.6},${cy - ry * 1.6} ${cx},${cy - ry * 0.7}
                 C ${cx + rx * 0.6},${cy - ry * 1.6} ${cx + rx * 1.3},${cy - ry * 0.5} ${cx},${cy + ry} Z" 
              fill="${color}" stroke="${borderColor}" stroke-width="1.5" />
      `;
    }

    // Default Round Ellipse
    return `
      <g class="tier-top">
        <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${color}" stroke="${borderColor}" stroke-width="1.5" filter="url(#cakeDropShadow)" />
        <ellipse cx="${cx}" cy="${cy}" rx="${rx - 3}" ry="${ry - 2}" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="1.5" />
      </g>
    `;
  }

  renderRosetteBorder(cx, cy, rx, ry, color, borderColor) {
    let pearls = '';
    const count = 18;
    for (let i = 0; i <= count; i++) {
      const angle = (Math.PI / count) * i;
      const px = cx - rx * Math.cos(angle);
      const py = cy + ry * Math.sin(angle);
      pearls += `<circle cx="${px}" cy="${py}" r="3.5" fill="${color}" stroke="${borderColor}" stroke-width="0.8" />`;
    }
    return pearls;
  }

  renderDrips(cx, cy, rx, ry, shape) {
    // Artisanal chocolate / caramel drip cascade
    const drips = [
      { offset: -0.85, len: 16 },
      { offset: -0.65, len: 24 },
      { offset: -0.4, len: 14 },
      { offset: -0.15, len: 28 },
      { offset: 0.1, len: 20 },
      { offset: 0.35, len: 26 },
      { offset: 0.6, len: 15 },
      { offset: 0.8, len: 22 }
    ];

    let dripPaths = `<g class="cake-drips">`;
    // Lip ring
    dripPaths += `<ellipse cx="${cx}" cy="${cy + 1}" rx="${rx}" ry="${ry}" fill="none" stroke="url(#dripGrad)" stroke-width="3" />`;

    drips.forEach(d => {
      const dx = cx + rx * d.offset;
      const dy = cy + ry * Math.sqrt(Math.max(0, 1 - d.offset * d.offset));
      dripPaths += `
        <path d="M ${dx - 3},${dy} Q ${dx},${dy + d.len} ${dx},${dy + d.len} Q ${dx},${dy + d.len} ${dx + 3},${dy}" fill="url(#dripGrad)" />
        <circle cx="${dx}" cy="${dy + d.len}" r="3" fill="#211007" />
      `;
    });
    dripPaths += `</g>`;
    return dripPaths;
  }

  renderInscription(cx, cy, message, pipingColor) {
    if (!message || message.trim() === '') return '';

    // Render cursive text piped across the top curve
    const cleanMsg = message.trim();
    const fontSize = cleanMsg.length > 22 ? 11 : (cleanMsg.length > 14 ? 13 : 15);

    return `
      <g class="piped-inscription" filter="url(#icingGlow)">
        <text x="${cx}" y="${cy + 4}" 
              text-anchor="middle" 
              fill="${pipingColor}" 
              font-family="'Playfair Display', cursive, serif" 
              font-size="${fontSize}" 
              font-style="italic" 
              font-weight="700" 
              letter-spacing="0.03em"
              style="text-shadow: 0 1px 2px rgba(255,255,255,0.8), 0 -1px 1px rgba(0,0,0,0.2);">
          ${cleanMsg}
        </text>
      </g>
    `;
  }

  renderDecorations(cx, cy, rx, ry, addons, photoDataUrl) {
    let deco = `<g class="toppings-layer">`;

    // Edible Photo Sheet
    if (photoDataUrl) {
      deco += `
        <!-- Edible sugar sheet print -->
        <g id="ediblePhotoGroup">
          <ellipse cx="${cx}" cy="${cy - 3}" rx="${rx * 0.55}" ry="${ry * 0.55}" fill="#FFF" stroke="#D4AF37" stroke-width="2" />
          <clipPath id="photoClip">
            <ellipse cx="${cx}" cy="${cy - 3}" rx="${rx * 0.53}" ry="${ry * 0.53}" />
          </clipPath>
          <image href="${photoDataUrl}" x="${cx - rx * 0.53}" y="${cy - 3 - ry * 0.53}" width="${rx * 1.06}" height="${ry * 1.06}" clip-path="url(#photoClip)" preserveAspectRatio="xMidYMid slice" />
        </g>
      `;
    }

    // French Macarons
    if (addons.includes('macarons')) {
      deco += `
        <g class="macarons-group">
          <!-- Left macaron (Pastel Rose) -->
          <ellipse cx="${cx - rx * 0.55}" cy="${cy - ry * 0.4}" rx="12" ry="7" fill="#F8BBD0" stroke="#E91E63" stroke-width="0.7" />
          <ellipse cx="${cx - rx * 0.55}" cy="${cy - ry * 0.4 + 2}" rx="11" ry="3" fill="#FFF" />
          <ellipse cx="${cx - rx * 0.55}" cy="${cy - ry * 0.4 + 4}" rx="12" ry="7" fill="#F8BBD0" stroke="#E91E63" stroke-width="0.7" />
          <!-- Right macaron (Pistachio) -->
          <ellipse cx="${cx + rx * 0.55}" cy="${cy - ry * 0.35}" rx="12" ry="7" fill="#C8E6C9" stroke="#4CAF50" stroke-width="0.7" />
          <ellipse cx="${cx + rx * 0.55}" cy="${cy - ry * 0.35 + 2}" rx="11" ry="3" fill="#FFF" />
          <ellipse cx="${cx + rx * 0.55}" cy="${cy - ry * 0.35 + 4}" rx="12" ry="7" fill="#C8E6C9" stroke="#4CAF50" stroke-width="0.7" />
        </g>
      `;
    }

    // Fresh Berries
    if (addons.includes('fresh-berries')) {
      deco += `
        <g class="fresh-berries-group">
          <!-- Red Cherries / Raspberries -->
          <circle cx="${cx - rx * 0.3}" cy="${cy - ry * 0.6}" r="7" fill="#9B111E" stroke="#5E0810" stroke-width="0.8" />
          <circle cx="${cx - rx * 0.3 + 2}" cy="${cy - ry * 0.6 - 2}" r="2" fill="rgba(255,255,255,0.6)" />
          
          <circle cx="${cx - rx * 0.15}" cy="${cy - ry * 0.7}" r="6.5" fill="#C2185B" />
          <circle cx="${cx + rx * 0.25}" cy="${cy - ry * 0.65}" r="7" fill="#9B111E" />
          
          <!-- Blueberries -->
          <circle cx="${cx + rx * 0.38}" cy="${cy - ry * 0.5}" r="5.5" fill="#1A237E" />
          <circle cx="${cx + rx * 0.38}" cy="${cy - ry * 0.5}" r="1.5" fill="#3949AB" />
        </g>
      `;
    }

    // 24K Gold Leaf Foil
    if (addons.includes('gold-leaf')) {
      deco += `
        <g class="gold-foil-group">
          <polygon points="${cx - 15},${cy - 8} ${cx - 8},${cy - 12} ${cx - 5},${cy - 6} ${cx - 12},${cy - 4}" fill="#F4D03F" stroke="#B8860B" stroke-width="0.5" />
          <polygon points="${cx + 18},${cy - 10} ${cx + 25},${cy - 14} ${cx + 22},${cy - 7}" fill="#F4D03F" stroke="#B8860B" stroke-width="0.5" />
          <circle cx="${cx - 28}" cy="${cy + 2}" r="2" fill="#FFD700" />
          <circle cx="${cx + 32}" cy="${cy + 1}" r="2.5" fill="#FFD700" />
        </g>
      `;
    }

    // Cake Topper (Acrylic Crown / Script)
    if (addons.includes('cake-topper')) {
      deco += `
        <g class="acrylic-topper">
          <!-- Stick -->
          <line x1="${cx}" y1="${cy - 5}" x2="${cx}" y2="${cy - 45}" stroke="#D4AF37" stroke-width="2.5" />
          <!-- Crown / Heart Motif -->
          <path d="M ${cx - 16},${cy - 45} L ${cx - 8},${cy - 38} L ${cx},${cy - 52} L ${cx + 8},${cy - 38} L ${cx + 16},${cy - 45} L ${cx + 14},${cy - 32} L ${cx - 14},${cy - 32} Z" fill="#D4AF37" stroke="#997A15" stroke-width="1" />
        </g>
      `;
    }

    // Sparkler Candle
    if (addons.includes('sparkler')) {
      deco += `
        <g class="sparkler-candle">
          <!-- Candle stick -->
          <line x1="${cx + 22}" y1="${cy - 4}" x2="${cx + 22}" y2="${cy - 35}" stroke="#E0E0E0" stroke-width="2" />
          <!-- Flame -->
          <path d="M ${cx + 22},${cy - 36} Q ${cx + 26},${cy - 44} ${cx + 22},${cy - 50} Q ${cx + 18},${cy - 44} ${cx + 22},${cy - 36}" fill="#FF9800" />
          <circle cx="${cx + 22}" cy="${cy - 40}" r="2.5" fill="#FFF" />
          <!-- Sparkles -->
          <line x1="${cx + 16}" y1="${cy - 48}" x2="${cx + 12}" y2="${cy - 52}" stroke="#FFD700" stroke-width="1.2" />
          <line x1="${cx + 28}" y1="${cy - 48}" x2="${cx + 32}" y2="${cy - 52}" stroke="#FFD700" stroke-width="1.2" />
        </g>
      `;
    }

    deco += `</g>`;
    return deco;
  }
}

// Export for app.js
window.CakeVisualizer = CakeVisualizer;
