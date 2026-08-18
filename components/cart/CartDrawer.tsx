'use client';

import { useState, useEffect } from 'react';
import { 
  ShoppingCart, 
  X, 
  Scale, 
  ShoppingBag, 
  ClipboardList, 
  Send, 
  Trash2, 
  Percent, 
  ArrowRight, 
  ArrowLeft, 
  MapPin, 
  Building, 
  Phone, 
  FileText, 
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import QuantitySelector from '../catalog/QuantitySelector';
import { useStore } from '../../context/StoreContext';
import { createQuoteAction } from '../../app/actions/orders';
import type { CartItem } from '../../types/catalog';
import { formatUSD, formatVES } from '../../lib/currency';

const POPULAR_ZONES = [
  'Las Mercedes',
  'Chacao',
  'Altamira',
  'La Castellana',
  'Los Palos Grandes',
  'El Hatillo',
  'Boleíta',
  'Catia',
  'La Candelaria',
  'El Paraíso',
  'San Bernardino',
  'Montalbán'
];

export default function CartDrawer() {
  const { 
    isCartOpen: isOpen, 
    setIsCartOpen, 
    cart, 
    bcvRate, 
    updateCartItemQuantity: onUpdateQty, 
    removeFromCart: onRemoveItem,
    clearCart,
    billingData,
    setBillingData
  } = useStore();

  const [activeStep, setActiveStep] = useState<'items' | 'checkout'>('items');
  const [notes, setNotes] = useState('');
  const [showValidationErrors, setShowValidationErrors] = useState(false);

  const onClose = () => {
    setIsCartOpen(false);
    setShowValidationErrors(false);
  };
  
  const onClearCart = () => {
    clearCart();
    setActiveStep('items');
  };

  const handleBillingChange = (field: keyof typeof billingData, value: string) => {
    setBillingData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSelectZone = (zoneName: string) => {
    setBillingData((prev) => ({ ...prev, zone: zoneName }));
  };

  // Lock body scroll when cart drawer is active
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('cart-open');
    } else {
      document.body.classList.remove('cart-open');
    }
    return () => {
      document.body.classList.remove('cart-open');
    };
  }, [isOpen]);

  // Reset to items tab if cart becomes empty
  useEffect(() => {
    if (cart.length === 0 && activeStep === 'checkout') {
      setActiveStep('items');
    }
  }, [cart.length, activeStep]);

  if (!isOpen) return null;

  // Cálculos Multi-Moneda y Descuentos en Tiempo Real
  let subtotalDetalUsd = 0;
  let totalUsd = 0;
  let totalSavingsUsd = 0;
  let totalItemsCount = 0;
  let wholesaleItemsCount = 0;

  cart.forEach((item: CartItem) => {
    const prod = item.product;
    const qty = item.qty === '' ? 0 : parseFloat(String(item.qty)) || 0;
    const minWholesaleQty = prod.minWholesaleQty || 30;
    const isWholesale = qty >= minWholesaleQty;

    const itemDetalCost = prod.priceDetal * qty;
    const itemActualPrice = isWholesale ? prod.priceMayor : prod.priceDetal;
    const itemActualCost = itemActualPrice * qty;

    subtotalDetalUsd += itemDetalCost;
    totalUsd += itemActualCost;
    totalItemsCount += qty;
    if (isWholesale && qty > 0) wholesaleItemsCount++;
  });

  // Floating-Point Arithmetic Safety
  subtotalDetalUsd = Math.round((subtotalDetalUsd + Number.EPSILON) * 100) / 100;
  totalUsd = Math.round((totalUsd + Number.EPSILON) * 100) / 100;
  
  totalSavingsUsd = Math.max(0, subtotalDetalUsd - totalUsd);
  totalSavingsUsd = Math.round((totalSavingsUsd + Number.EPSILON) * 100) / 100;

  const activeBcvRate = bcvRate && bcvRate > 0 ? bcvRate : 36.50;
  let totalBs = totalUsd * activeBcvRate;
  totalBs = Math.round((totalBs + Number.EPSILON) * 100) / 100;

  const isCustomerInfoValid = Boolean(
    billingData?.restName?.trim() && billingData?.zone?.trim()
  );

  // Generador de Cotizaciones por WhatsApp
  const handleSendWhatsapp = () => {
    const customerName = billingData?.restName?.trim();
    const deliveryZone = billingData?.zone?.trim();

    if (cart.length === 0) {
      alert('Tu cotización está vacía. Agrega productos antes de cotizar.');
      return;
    }

    if (!customerName || !deliveryZone) {
      setShowValidationErrors(true);
      setActiveStep('checkout');
      return;
    }

    const now = new Date();
    const vzlaOptions: Intl.DateTimeFormatOptions = { timeZone: 'America/Caracas' };
    const dateStr = now.toLocaleDateString('es-VE', { ...vzlaOptions, day: '2-digit', month: '2-digit', year: 'numeric' });
    const timeStr = now.toLocaleTimeString('es-VE', { ...vzlaOptions, hour: '2-digit', minute: '2-digit', hour12: true });

    let itemsText = '';
    cart.forEach((item: CartItem) => {
      const prod = item.product;
      const qty = item.qty === '' ? 0 : parseFloat(String(item.qty)) || 0;
      if (qty === 0) return;
      
      const minWholesaleQty = prod.minWholesaleQty || 30;
      const isWholesale = qty >= minWholesaleQty;
      const unitPrice = isWholesale ? prod.priceMayor : prod.priceDetal;
      const sub = Math.round(((unitPrice * qty) + Number.EPSILON) * 100) / 100;

      const badgeInfo = prod.changes || prod.wholesaleNote || '';
      const badgeText = badgeInfo ? ` [${badgeInfo}]` : '';

      itemsText += `• ${qty} ${prod.unit} — *${prod.name}* ${isWholesale ? '(Al Mayor)' : '(Detal)'}${badgeText} ➡️ *${formatUSD(sub)}* (${formatUSD(unitPrice)}/${prod.unit})\n`;
    });

    let msg = `*NUEVA COTIZACIÓN AL MAYOR - LOS CAFETEROS* 🚛\n\n`;
    msg += `📅 *Fecha:* ${dateStr} | 🕒 *Hora:* ${timeStr}\n\n`;

    msg += `👤 *Cliente:* ${customerName}\n`;
    if (billingData?.rif) msg += `📝 *RIF:* ${billingData.rif}\n`;
    if (billingData?.phone) msg += `📞 *Teléfono:* ${billingData.phone}\n`;
    msg += `📍 *Zona Despacho:* ${deliveryZone}\n`;
    msg += `\n🛒 *DETALLE DEL PEDIDO:*\n${itemsText}\n`;

    msg += `-----------------------------------\n`;
    msg += `💵 *Subtotal al Detal:* ${formatUSD(subtotalDetalUsd)}\n`;
    if (totalSavingsUsd > 0) {
      msg += `🌟 *Descuento por Volumen:* -${formatUSD(totalSavingsUsd)}\n`;
    }
    msg += `💵 *TOTAL ESTIMADO (USD):* *${formatUSD(totalUsd)}*\n`;
    msg += `🇻🇪 *TOTAL BCV (Bs):* *${formatVES(totalUsd, activeBcvRate)}* (Tasa: ${activeBcvRate.toFixed(2)})\n`;
    msg += `-----------------------------------\n\n`;

    if (notes.trim()) {
      msg += `📝 *Observaciones:* ${notes.trim()}\n\n`;
    }

    msg += `_Solicitud generada automáticamente desde la web oficial de LOS CAFETEROS._`;

    // Trigger Server Action en background
    createQuoteAction({
      customerName: customerName,
      rif: billingData?.rif || '',
      phone: billingData?.phone || '',
      zone: deliveryZone,
      totalUsd: totalUsd,
      totalBs: totalBs,
      bcvRate: activeBcvRate,
      items: cart.map((item: CartItem) => {
        const parsedQty = parseFloat(String(item.qty)) || 0;
        const minWq = item.product.minWholesaleQty || 30;
        const unitPrice = parsedQty >= minWq ? item.product.priceMayor : item.product.priceDetal;
        return {
          id: item.product.id,
          name: item.product.name,
          qty: parsedQty,
          unitPrice: unitPrice,
          subtotal: Math.round(((unitPrice * parsedQty) + Number.EPSILON) * 100) / 100,
          isWholesale: parsedQty >= minWq
        };
      }),
      notes: notes
    }).catch(err => console.warn('Mock Supabase failed silently:', err));

    const encoded = encodeURIComponent(msg);
    const waWindow = window.open(`https://wa.me/584247087749?text=${encoded}`, '_blank', 'noopener,noreferrer');
    if (waWindow) waWindow.opener = null;

    // Limpiar carrito tras abrir WhatsApp
    setTimeout(() => {
      onClearCart();
      setNotes('');
      onClose();
    }, 800);
  };

  return (
    <div className="drawer-overlay">
      <div className="cart-drawer cart-drawer-content">
        {/* Header Principal */}
        <div className="drawer-header">
          <div className="drawer-title-group">
            <div className="drawer-header-icon-wrapper">
              <ShoppingCart size={22} color="var(--color-verde-hoja)" />
            </div>
            <div>
              <h3>Cotización de Pedido</h3>
              <span className="drawer-subtitle">Feria de Hortalizas LOS CAFETEROS • B2B & Detal</span>
            </div>
          </div>
          <button className="drawer-close" onClick={onClose} aria-label="Cerrar carrito">
            <X size={18} />
          </button>
        </div>

        {/* Pestañas Superiores de Igual Tamaño (50% / 50%) */}
        {cart.length > 0 && (
          <div className="drawer-steps-nav">
            <button
              type="button"
              className={`drawer-step-tab ${activeStep === 'items' ? 'active' : ''}`}
              onClick={() => setActiveStep('items')}
            >
              <ShoppingBag size={17} />
              <span>1. Rubros ({cart.length})</span>
            </button>
            <button
              type="button"
              className={`drawer-step-tab ${activeStep === 'checkout' ? 'active' : ''}`}
              onClick={() => setActiveStep('checkout')}
            >
              <ClipboardList size={17} />
              <span>2. Datos de Despacho</span>
              {isCustomerInfoValid && <CheckCircle2 size={15} className="tab-valid-icon" />}
            </button>
          </div>
        )}

        <div className="drawer-body">
          {cart.length === 0 ? (
            <div className="empty-cart-view">
              <div className="empty-cart-icon-wrapper">
                <ShoppingBag size={48} className="empty-cart-icon" />
              </div>
              <h4>Tu cotización está vacía</h4>
              <p>Agrega hortalizas y frutas frescas desde el catálogo para calcular tu pedido en vivo al mayor o al detal.</p>
              <button className="btn btn-secondary empty-catalog-btn" onClick={onClose}>
                Explorar Catálogo
              </button>
            </div>
          ) : (
            <>
              {/* PASO 1: LISTA DE RUBROS & CANTIDADES */}
              {activeStep === 'items' && (
                <div className="step-container-items animate-fade-in">
                  {/* Caja de Progreso de Descuento por Volumen */}
                  <div className="cart-wholesale-progress-box">
                    <div className="progress-info">
                      <span className="progress-title">
                        <Scale size={15} color="var(--color-verde-hoja-dark)" /> 
                        Tarifa Mayorista por Rubro (30+ kg)
                      </span>
                      <span className="progress-count-pill">
                        <strong>{wholesaleItemsCount} de {cart.length}</strong> al Mayor
                      </span>
                    </div>
                    <div className="progress-bar-bg">
                      <div
                        className="progress-bar-fill"
                        style={{ width: `${Math.min(100, (wholesaleItemsCount / Math.max(1, cart.length)) * 100)}%` }}
                      ></div>
                    </div>
                    {totalSavingsUsd > 0 ? (
                      <p className="progress-status-msg text-success">
                        <Sparkles size={14} className="inline-sparkle" /> 
                        ¡Estás ahorrando <strong>${totalSavingsUsd.toFixed(2)} USD</strong> en este pedido con tarifa al mayor!
                      </p>
                    ) : (
                      <p className="progress-status-msg">
                        💡 Agrega 30 kg o más de un rubro individual para activar su tarifa especial al mayor.
                      </p>
                    )}
                  </div>

                  <div className="cart-items-header-bar">
                    <span>Rubros en Cotización ({cart.length})</span>
                    <button className="btn-clear-all" onClick={onClearCart} title="Vaciar toda la lista">
                      <Trash2 size={14} /> Vaciar cotización
                    </button>
                  </div>

                  <div className="cart-items-list-v2">
                    {cart.map((item) => {
                      const prod = item.product;
                      const qty = parseFloat(String(item.qty)) || 0;
                      const minWholesaleQty = prod.minWholesaleQty || 30;
                      const isWholesale = qty >= minWholesaleQty;
                      const unitPrice = isWholesale ? prod.priceMayor : prod.priceDetal;
                      const itemSubtotal = unitPrice * qty;
                      const savingPercent = prod.priceDetal > 0
                        ? Math.round(((prod.priceDetal - prod.priceMayor) / prod.priceDetal) * 100)
                        : 0;

                      return (
                        <div key={prod.id} className={`cart-item-card ${isWholesale ? 'item-wholesale-active' : ''}`}>
                          <div className="item-card-top">
                            <div className="item-emoji">{prod.emoji}</div>
                            <div className="item-meta">
                              <div className="item-title">{prod.name}</div>
                              <div className="item-unit-rate">
                                <span className="item-rate-cost">${unitPrice.toFixed(2)} / {prod.unit}</span>
                                {isWholesale ? (
                                  <span className="badge-wholesale-inline">✨ Al Mayor (-{savingPercent}%)</span>
                                ) : (
                                  <span className="badge-detal-inline">Detal</span>
                                )}
                              </div>
                            </div>
                            <div className="item-total-col">
                              <div className="item-subtotal-val">${itemSubtotal.toFixed(2)}</div>
                              <button
                                className="btn-remove-item"
                                onClick={() => onRemoveItem(prod.id)}
                                title="Eliminar rubro"
                                aria-label={`Eliminar ${prod.name}`}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>

                          <div className="item-card-bottom">
                            <QuantitySelector
                              value={item.qty}
                              onChange={(newQty) => {
                                if (newQty !== '' && parseFloat(String(newQty)) <= 0) onRemoveItem(prod.id);
                                else onUpdateQty(prod.id, newQty);
                              }}
                              unit={prod.unit}
                              min={0}
                              max={999}
                              showQuickPills={true}
                              isWholesaleActive={isWholesale}
                              minWholesaleQty={minWholesaleQty}
                              savingPercent={savingPercent}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* PASO 2: DATOS DEL CLIENTE & DESPACHO */}
              {activeStep === 'checkout' && (
                <div className="step-container-checkout animate-fade-in">
                  <div className="dispatch-info-banner">
                    <div className="dispatch-banner-header">
                      <ClipboardList size={18} color="var(--color-verde-hoja-dark)" />
                      <div>
                        <h4>Datos del Cliente y Despacho</h4>
                        <p>Completa tus datos para coordinar el pesaje exacto y horario de despacho en Caracas.</p>
                      </div>
                    </div>
                  </div>

                  <div className="restaurant-form-section-v2">
                    <div className="form-group-enhanced">
                      <label className="form-label-enhanced">
                        <Building size={14} color="var(--color-verde-hoja)" />
                        <span>Nombre / Restaurante o Comercio <strong>*</strong></span>
                      </label>
                      <input
                        type="text"
                        className={`form-input-enhanced ${showValidationErrors && !billingData?.restName?.trim() ? 'input-error' : ''}`}
                        placeholder="Ej: Trattoria Bellini / Juan Pérez"
                        value={billingData?.restName || ''}
                        onChange={(e) => handleBillingChange('restName', e.target.value)}
                        autoFocus
                      />
                      {showValidationErrors && !billingData?.restName?.trim() && (
                        <span className="field-error-msg">Por favor indica el nombre del cliente o restaurante</span>
                      )}
                    </div>

                    <div className="form-row-2col">
                      <div className="form-group-enhanced">
                        <label className="form-label-enhanced">
                          <FileText size={14} color="rgba(13, 13, 13, 0.45)" />
                          <span>RIF o Cédula (Opcional)</span>
                        </label>
                        <input
                          type="text"
                          className="form-input-enhanced"
                          placeholder="Ej: J-12345678-0"
                          value={billingData?.rif || ''}
                          onChange={(e) => handleBillingChange('rif', e.target.value)}
                        />
                      </div>

                      <div className="form-group-enhanced">
                        <label className="form-label-enhanced">
                          <Phone size={14} color="rgba(13, 13, 13, 0.45)" />
                          <span>Teléfono WhatsApp</span>
                        </label>
                        <input
                          type="tel"
                          className="form-input-enhanced"
                          placeholder="Ej: 0414-1234567"
                          value={billingData?.phone || ''}
                          onChange={(e) => handleBillingChange('phone', e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="form-group-enhanced">
                      <label className="form-label-enhanced">
                        <MapPin size={14} color="var(--color-verde-hoja)" />
                        <span>Punto o Zona de Despacho en Caracas <strong>*</strong></span>
                      </label>
                      <input
                        type="text"
                        className={`form-input-enhanced ${showValidationErrors && !billingData?.zone?.trim() ? 'input-error' : ''}`}
                        placeholder="Ej: Las Mercedes, Calle París / Chacao..."
                        value={billingData?.zone || ''}
                        onChange={(e) => handleBillingChange('zone', e.target.value)}
                      />
                      {showValidationErrors && !billingData?.zone?.trim() && (
                        <span className="field-error-msg">Por favor indica la zona de entrega</span>
                      )}

                      {/* Píldoras de Selección Rápida de Zonas */}
                      <div className="quick-zones-container">
                        <span className="quick-zones-label">Sugerencias rápidas:</span>
                        <div className="quick-zones-list">
                          {POPULAR_ZONES.map((zone) => {
                            const isSelected = billingData?.zone?.toLowerCase().includes(zone.toLowerCase());
                            return (
                              <button
                                key={zone}
                                type="button"
                                className={`quick-zone-pill ${isSelected ? 'zone-pill-active' : ''}`}
                                onClick={() => handleSelectZone(zone)}
                              >
                                {zone}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="form-group-enhanced">
                      <label className="form-label-enhanced">
                        <ClipboardList size={14} color="rgba(13, 13, 13, 0.45)" />
                        <span>Observaciones / Preferencias de Calidad</span>
                      </label>
                      <textarea
                        rows={2}
                        className="form-textarea-enhanced"
                        placeholder="Ej: Pimentones bien verdes, tomates firmes para rebanar, aguacates listos..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                    </div>

                    <div className="saved-data-notice">
                      <span>💾 Tus datos se guardan en este dispositivo para futuras cotizaciones.</span>
                    </div>

                    {/* Resumen de Cotización: Dinámico / Desplegable */}
                    {!isCustomerInfoValid ? (
                      /* Estado 1: Pestaña inferior Ultra-Reducida con letras pequeñas */
                      <div className="quote-summary-mini animate-fade-in">
                        <div className="mini-price-info">
                          <span className="mini-price-label">Total Estimado:</span>
                          <strong className="mini-price-usd">{formatUSD(totalUsd)}</strong>
                          <span className="mini-price-bcv">({formatVES(totalUsd, activeBcvRate)})</span>
                        </div>
                        <div className="mini-prompt-text">
                          <span>✍️ Completa tu Nombre y Zona arriba para activar WhatsApp</span>
                        </div>
                      </div>
                    ) : (
                      /* Estado 2: Desplegado en tamaño normal con botón de WhatsApp */
                      <div className="quote-summary-card quote-summary-card-expanded animate-expand-in">
                        <div className="summary-compact-rows">
                          <div className="summary-compact-row">
                            <span>Subtotal Detal:</span>
                            <span>{formatUSD(subtotalDetalUsd)}</span>
                          </div>
                          {totalSavingsUsd > 0 && (
                            <div className="summary-compact-row saving-compact-row">
                              <span><Percent size={12} /> Ahorro Al Mayor:</span>
                              <span className="saving-val">-{formatUSD(totalSavingsUsd)}</span>
                            </div>
                          )}
                          <div className="summary-compact-row total-compact-row">
                            <span className="total-title">Total Estimado USD:</span>
                            <span className="total-val-usd">{formatUSD(totalUsd)}</span>
                          </div>
                          <div className="summary-compact-row bcv-compact-row">
                            <span>Ref. BCV ({activeBcvRate.toFixed(2)} Bs/$):</span>
                            <span className="bcv-val-bs">{formatVES(totalUsd, activeBcvRate)}</span>
                          </div>
                        </div>

                        <button 
                          type="button" 
                          className="btn btn-whatsapp btn-send-quote" 
                          onClick={handleSendWhatsapp}
                        >
                          <Send size={18} />
                          <span>Enviar Cotización a WhatsApp</span>
                        </button>

                        <p className="whatsapp-disclaimer">
                          🚚 Confirmación inmediata de disponibilidad, peso exacto y horario de despacho.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer para Paso 1: Botón para Avanzar */}
        {cart.length > 0 && activeStep === 'items' && (
          <div className="drawer-footer-step1">
            <div className="footer-step1-total">
              <span className="step1-total-label">Total Estimado:</span>
              <div className="step1-total-values">
                <strong className="step1-total-usd">{formatUSD(totalUsd)}</strong>
                <span className="step1-total-bcv">({formatVES(totalUsd, activeBcvRate)})</span>
              </div>
            </div>
            <button 
              type="button" 
              className="btn btn-primary btn-step-continue" 
              onClick={() => setActiveStep('checkout')}
            >
              <span>Continuar a Despacho</span>
              <ArrowRight size={18} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
