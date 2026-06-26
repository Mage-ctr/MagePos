
import { jsPDF } from 'jspdf';
import { Sale, CashShift } from '../types';
import { APP_CONFIG, DEFAULT_USERS } from '../constants';

// ==========================================
// CONFIGURACIÓN GENERAL DE LA IMPRESORA
// ==========================================
// El ancho estándar de impresoras térmicas grandes es 80mm.
const PAPER_WIDTH = 80; 

// ==========================================
// MÁRGENES (Espacios en blanco a los lados)
// ==========================================
const MARGIN_LEFT = 6; 
const MARGIN_RIGHT = 10; 

// CONTENT_WIDTH: El espacio útil para escribir.
const CONTENT_WIDTH = PAPER_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;

// Helper para formato de moneda
const fmt = (num: number) => {
    return new Intl.NumberFormat('es-PE', {
        style: 'currency', 
        currency: 'PEN', 
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(num);
};

export const generateReceiptPDF = (sale: Sale, returnBlob: boolean = false) => {
    
    // 1. CREAR DOCUMENTO
    // Calculamos alto estimado
    // Agregamos un extra si hay logo
    const headerHeight = APP_CONFIG.logo ? 20 : 0;
    const estimatedHeight = 160 + headerHeight + (sale.items.length * 15); // Increased height estimate
    
    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [PAPER_WIDTH, estimatedHeight] 
    });

    // 2. FUENTE BASE
    doc.setFont("helvetica", "bold");
    
    // VARIABLE 'Y' (CURSOR VERTICAL)
    let y = 10; 

    // ==========================================
    // FUNCIONES DE AYUDA (HERRAMIENTAS DE DIBUJO)
    // ==========================================

    // Función para CENTRAR texto automáticamente dentro de los márgenes definidos
    const centerText = (text: string, size: number = 10, weight: 'bold' | 'normal' = 'bold') => {
        doc.setFont("helvetica", weight);
        doc.setFontSize(size); // Tamaño de letra
        
        // Calculamos el ancho del texto para saber dónde empezar a pintar
        const textWidth = doc.getTextWidth(text);
        
        // Fórmula matemática para centrar: MargenIzquierdo + (EspacioDisponible - AnchoTexto) / 2
        const x = MARGIN_LEFT + (CONTENT_WIDTH - textWidth) / 2;
        
        doc.text(text, x, y); // Pintar texto
        y += size * 0.45; // Bajar el cursor un poco (depende del tamaño de letra)
    };

    // Función para poner TEXTO A LA IZQUIERDA y VALOR A LA DERECHA (Ej: Fecha: .... 12/12/2023)
    const addLinePair = (key: string, value: string, size: number = 10) => {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(size);
        doc.text(key, MARGIN_LEFT, y); // Pinta la etiqueta a la izquierda
        
        doc.setFont("helvetica", "bold");
        const valWidth = doc.getTextWidth(value);
        // Pinta el valor pegado al margen derecho
        doc.text(value, PAPER_WIDTH - MARGIN_RIGHT - valWidth, y);
        
        y += size * 0.6; // Bajar cursor
    };

    // Función para dibujar una LÍNEA SEPARADORA
    const drawSeparator = () => {
        y += 2; // Un pequeño espacio antes de la línea
        doc.setLineWidth(0.3); // Grosor de la línea
        doc.line(MARGIN_LEFT, y, PAPER_WIDTH - MARGIN_RIGHT, y); // Dibuja de izquierda a derecha
        y += 5; // Espacio después de la línea
    };

    // ==========================================
    // ENCABEZADO (LOGO Y DATOS EMPRESA)
    // ==========================================
    const rConfig = APP_CONFIG.receipt;

    // Render Logo if present
    if (APP_CONFIG.logo) {
        try {
            const logoWidth = 30; // Max width in mm
            const logoHeight = 20; // Max height in mm
            const x = (PAPER_WIDTH - logoWidth) / 2;
            
            doc.addImage(APP_CONFIG.logo, 'PNG', x, y, logoWidth, logoHeight, undefined, 'FAST');
            y += logoHeight + 2;
        } catch (e) {
            console.error("Error adding logo to PDF", e);
        }
    }

    if (rConfig.showName) {
        centerText(APP_CONFIG.storeName, 14, 'bold'); 
        y += 2; 
    }
    
    if (rConfig.showAddress && APP_CONFIG.address) {
        centerText(APP_CONFIG.address, 9, 'normal');
    }
    
    if (rConfig.showPhone && APP_CONFIG.phone) {
        centerText(`Tel: ${APP_CONFIG.phone}`, 9, 'normal');
    }

    drawSeparator(); // Línea ___________

    // ==========================================
    // CUERPO DEL TICKET
    // ==========================================
    centerText("RECIBO DE VENTA", 12, 'bold');
    
    // CAMBIO AQUI: Mostrar ID diario si existe, sino el UUID corto
    const ticketId = sale.dailyId ? `#${sale.dailyId}` : `#${sale.id.slice(-8).toUpperCase()}`;
    centerText(ticketId, 10, 'normal');
    y += 5;
    
    addLinePair("Fecha:", new Date(sale.timestamp).toLocaleDateString());
    addLinePair("Hora:", new Date(sale.timestamp).toLocaleTimeString());
    
    drawSeparator();

    // Encabezados de Tabla
    // Ajuste: Movemos DESCRIPCIÓN un poco a la derecha (14mm) para dar espacio a cantidades decimales (ej: 0.55kg)
    const COL_DESC_X = MARGIN_LEFT + 14;

    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("CANT", MARGIN_LEFT, y);
    doc.text("DESCRIPCIÓN", COL_DESC_X, y);
    doc.text("TOTAL", PAPER_WIDTH - MARGIN_RIGHT - 10, y);
    y += 4;

    // Lista de Productos
    doc.setFont("helvetica", "normal");
    
    // CALCULAR TOTALES DE REEMBOLSO
    let totalRefundedAmount = 0;

    sale.items.forEach(item => {
        // Check refund status
        const refundedQty = item.refundedQty || 0;
        const isFullyRefunded = refundedQty >= item.quantity;
        const hasPartialRefund = refundedQty > 0;
        
        if (hasPartialRefund) {
            totalRefundedAmount += (refundedQty * item.appliedPrice);
        }
        
        // --- Lógica de Visualización de Cantidad ---
        let qtyStr = "";
        if (item.isWeighable) {
            const roundedQty = Math.round((item.quantity + Number.EPSILON) * 100) / 100;
            qtyStr = `${roundedQty}${item.unit}`;
        } else {
            qtyStr = item.quantity.toString();
        }

        doc.text(qtyStr, MARGIN_LEFT + 2, y);
        
        // Nombre
        const name = item.name.length > 17 ? item.name.substring(0, 17) + ".." : item.name;
        doc.text(name, COL_DESC_X, y);
        
        // Precio Total
        const totalStr = fmt(item.total);
        const tW = doc.getTextWidth(totalStr);
        doc.text(totalStr, PAPER_WIDTH - MARGIN_RIGHT - tW, y);

        // Strikethrough if fully refunded
        if (isFullyRefunded) {
             doc.setLineWidth(0.5);
             doc.line(MARGIN_LEFT, y - 1, PAPER_WIDTH - MARGIN_RIGHT, y - 1); // Line through text
        }

        y += 5; // Siguiente línea

        // Add Refund Sub-line if needed
        if (hasPartialRefund) {
             doc.setFontSize(8);
             doc.setFont("helvetica", "bold");
             let refundQtyStr = "";
             
             if (item.isWeighable) {
                 const rRounded = Math.round((refundedQty + Number.EPSILON) * 100) / 100;
                 refundQtyStr = `${rRounded}${item.unit}`;
             } else {
                 refundQtyStr = refundedQty.toString();
             }

             const refundText = `(DEVUELTO: -${refundQtyStr})`;
             doc.text(refundText, COL_DESC_X, y);
             doc.setFontSize(9);
             doc.setFont("helvetica", "normal");
             y += 4;
        }
    });

    drawSeparator();
    
    // Subtotal e Impuestos
    doc.setFontSize(10);
    // Si hay devoluciones, aclaramos que estos son los valores "Originales"
    addLinePair(totalRefundedAmount > 0 ? "Subtotal Orig.:" : "Subtotal:", fmt(sale.subtotal), 9);

    if (sale.taxTotal > 0) {
        addLinePair("Impuestos:", fmt(sale.taxTotal), 9);
    }
    if (sale.discountTotal > 0) {
        addLinePair("Descuento:", `-${fmt(sale.discountTotal)}`, 9);
    }

    y += 2;

    // LÓGICA DE TOTALES CON DEVOLUCIÓN
    if (totalRefundedAmount > 0) {
        // Mostrar desglose de resta
        const netTotal = sale.total - totalRefundedAmount;

        doc.setFont("helvetica", "normal");
        addLinePair("Total Venta:", fmt(sale.total), 9);
        addLinePair("Reembolsos (-):", `-${fmt(totalRefundedAmount)}`, 9);
        
        drawSeparator(); // Pequeña línea extra para separar

        // Total Neto
        doc.setFontSize(16);
        doc.setFont("helvetica", "bold");
        doc.text("TOTAL NETO:", MARGIN_LEFT, y + 2);
        const totalStr = fmt(netTotal);
        const totalWidth = doc.getTextWidth(totalStr);
        doc.text(totalStr, PAPER_WIDTH - MARGIN_RIGHT - totalWidth, y + 2);
    } else {
        // Total Normal
        doc.setFontSize(16);
        doc.setFont("helvetica", "bold");
        doc.text("TOTAL:", MARGIN_LEFT, y + 2);
        const totalStr = fmt(sale.total);
        const totalWidth = doc.getTextWidth(totalStr);
        doc.text(totalStr, PAPER_WIDTH - MARGIN_RIGHT - totalWidth, y + 2);
    }
    
    y += 10;
    
    // Métodos de Pago
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("FORMAS DE PAGO:", MARGIN_LEFT, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    Object.entries(sale.paymentDetails).forEach(([method, amount]) => {
        if (amount > 0) {
            const amtStr = fmt(amount);
            const transferCode = sale.transactionCodes?.[method];
            
            const methodLabel = transferCode ? `${method} (${transferCode})` : `- ${method}`;
            
            doc.text(methodLabel, MARGIN_LEFT, y);
            doc.text(amtStr, PAPER_WIDTH - MARGIN_RIGHT - doc.getTextWidth(amtStr), y);
            y += 4;
        }
    });

    // ==========================================
    // PIE DE PÁGINA
    // ==========================================
    y += 5;
    if (rConfig.footerMessage) {
        centerText(rConfig.footerMessage, 10, 'bold');
        y += 5;
    }
    // CAMBIO SOLICITADO
    centerText("Sistema MC POS", 8, 'normal');

    // 3. GENERAR Y ABRIR PDF
    finalizePDF(doc, returnBlob, `Ticket_${sale.dailyId || sale.id.slice(-6)}.pdf`);
};

// =======================================================
// NUEVA FUNCIÓN: GENERAR REPORTE DE CIERRE DE CAJA
// =======================================================
export const generateShiftReportPDF = (shift: CashShift, breakdown: Record<string, number>, returnBlob: boolean = false, extraStats?: { refunds: number, refundBreakdown?: Record<string, number>, expenses: number }) => {
    
    // Obtener nombre usuario
    const user = DEFAULT_USERS.find(u => u.id === shift.userId);
    const userName = user ? user.name : "Usuario";

    const headerHeight = APP_CONFIG.logo ? 20 : 0;
    const estimatedHeight = 260 + headerHeight; // Aumentar altura para incluir movimientos y devoluciones
    
    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [PAPER_WIDTH, estimatedHeight] 
    });

    doc.setFont("helvetica", "bold");
    let y = 10; 

    // HELPERS (Reutilizados de arriba pero inline para scope)
    const centerText = (text: string, size: number = 10, weight: 'bold' | 'normal' = 'bold') => {
        doc.setFont("helvetica", weight);
        doc.setFontSize(size);
        const textWidth = doc.getTextWidth(text);
        const x = MARGIN_LEFT + (CONTENT_WIDTH - textWidth) / 2;
        doc.text(text, x, y);
        y += size * 0.45;
    };
    const addLinePair = (key: string, value: string, size: number = 10) => {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(size);
        doc.text(key, MARGIN_LEFT, y);
        doc.setFont("helvetica", "bold");
        const valWidth = doc.getTextWidth(value);
        doc.text(value, PAPER_WIDTH - MARGIN_RIGHT - valWidth, y);
        y += size * 0.6;
    };
    const drawSeparator = () => {
        y += 2;
        doc.setLineWidth(0.3);
        doc.line(MARGIN_LEFT, y, PAPER_WIDTH - MARGIN_RIGHT, y);
        y += 5;
    };

    // --- ENCABEZADO ---
    if (APP_CONFIG.logo) {
        try {
            const logoWidth = 30; 
            const logoHeight = 20; 
            const x = (PAPER_WIDTH - logoWidth) / 2;
            doc.addImage(APP_CONFIG.logo, 'PNG', x, y, logoWidth, logoHeight, undefined, 'FAST');
            y += logoHeight + 2;
        } catch (e) {}
    }
    centerText(APP_CONFIG.storeName, 14, 'bold'); 
    y += 5;
    centerText("CIERRE DE CAJA", 12, 'bold');
    drawSeparator();

    // --- INFO GENERAL ---
    addLinePair("Cajero:", userName);
    addLinePair("Inicio:", new Date(shift.startTime).toLocaleString());
    addLinePair("Fin:", shift.endTime ? new Date(shift.endTime).toLocaleString() : "En Curso");
    drawSeparator();

    // --- DINEROS ---
    centerText("BALANCE GENERAL", 11, 'bold');
    y += 4;
    
    // 1. Base Inicial
    addLinePair("Base Inicial (+):", fmt(shift.initialBase));
    
    // 2. Ventas Totales
    addLinePair("Ventas Totales (+):", fmt(shift.totalSales || 0));

    // 3. Movimientos (NUEVO)
    if ((shift.totalCashIn || 0) > 0) {
        addLinePair("Entradas Extras (+):", fmt(shift.totalCashIn || 0));
    }
    
    // LOGICA SPLIT (Refunds vs Expenses)
    // Si pasamos extraStats, usamos eso. Si no, usamos totalCashOut generico.
    if (extraStats) {
        if (extraStats.refunds > 0) {
            addLinePair("Devoluciones (-):", fmt(extraStats.refunds));
            // Mostrar desglose de devoluciones si existe
            if (extraStats.refundBreakdown) {
                Object.entries(extraStats.refundBreakdown).forEach(([method, amount]) => {
                    if (amount > 0) {
                        addLinePair(`  ∙ ${method}:`, `-${fmt(amount)}`, 8);
                    }
                });
            }
        }
        if (extraStats.expenses > 0) {
            addLinePair("Gastos Operativos (-):", fmt(extraStats.expenses));
        }
    } else {
        // Fallback antiguo
        if ((shift.totalCashOut || 0) > 0) {
             addLinePair("Gastos/Salidas (-):", fmt(shift.totalCashOut || 0));
        }
    }
    
    y += 2;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("DESGLOSE DE VENTAS:", MARGIN_LEFT, y);
    y += 5;

    // 3. Desglose detallado
    // Calcular efectivo de ventas para mostrarlo explícito
    let cashSales = breakdown['Efectivo'] || 0;
    
    // Listar todos los medios
    addLinePair("- Efectivo:", fmt(cashSales), 9);
    Object.entries(breakdown).forEach(([method, amount]) => {
        if (method !== 'Efectivo' && amount > 0) {
            addLinePair(`- ${method}:`, fmt(amount), 9);
        }
    });

    drawSeparator();

    // --- ARQUEO DE EFECTIVO ---
    centerText("ARQUEO EFECTIVO", 11, 'bold');
    y += 4;

    const expected = (shift.expectedFinalCash || 0); // Base + Ventas Efectivo + In - Out
    const actual = (shift.actualFinalCash || 0);
    const diff = (shift.difference || 0);

    addLinePair("Debe haber en caja:", fmt(expected));
    addLinePair("Dinero contado (Real):", fmt(actual));
    
    y += 2;
    // Resaltar Diferencia
    doc.setFontSize(11);
    doc.text("DIFERENCIA:", MARGIN_LEFT, y);
    doc.setFont("helvetica", "bold");
    const diffStr = (diff > 0 ? "+" : "") + fmt(diff);
    const diffW = doc.getTextWidth(diffStr);
    doc.text(diffStr, PAPER_WIDTH - MARGIN_RIGHT - diffW, y);
    
    y += 8;

    // --- SALIDA ---
    drawSeparator();
    addLinePair("Base prox. turno:", fmt(shift.nextShiftBase || 0));
    addLinePair("Retiro (Ganancia):", fmt(shift.withdrawnAmount || 0));

    // --- FIRMA ---
    y += 15;
    doc.setLineWidth(0.1);
    doc.line(MARGIN_LEFT + 10, y, PAPER_WIDTH - MARGIN_RIGHT - 10, y);
    y += 5;
    centerText("Firma Cajero", 9, 'normal');

    // IMPRIMIR
    finalizePDF(doc, returnBlob, `Cierre_${shift.id.slice(-6)}.pdf`);
};

// Helper para finalizar
const finalizePDF = (doc: jsPDF, returnBlob: boolean, fileName: string) => {
    if (APP_CONFIG.printer.silentPrint && !returnBlob) {
        doc.autoPrint();
        const pdfBlob = doc.output('blob');
        const pdfUrl = URL.createObjectURL(pdfBlob);
        
        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        iframe.src = pdfUrl;
        document.body.appendChild(iframe);
        
        iframe.onload = () => {
             setTimeout(() => {
                 iframe.contentWindow?.print();
             }, 500);
        };
        
        setTimeout(() => {
            if (document.body.contains(iframe)) {
                document.body.removeChild(iframe);
            }
            URL.revokeObjectURL(pdfUrl);
        }, 60000);

    } else if (returnBlob) {
        // @ts-ignore
        return doc.output('blob');
    } else {
        // CAMBIO: SOLO ABRIR EN NUEVA PESTAÑA (NO DESCARGAR)
        // doc.save(fileName); // <--- Eliminado
        
        const pdfBlob = doc.output('blob');
        const pdfUrl = URL.createObjectURL(pdfBlob);
        window.open(pdfUrl, '_blank');
        
        setTimeout(() => {
            URL.revokeObjectURL(pdfUrl);
        }, 60000);
    }
};
