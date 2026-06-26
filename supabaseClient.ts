/// <reference types="vite/client" />

// MOCK OFFLINE SUPABASE CLIENT FOR NEXUS POS
// This allows the app to operate 100% offline using localStorage, bypassing database connections entirely.

console.log("%c[Mister Solutions] 🔌 Usando base de datos fuera de línea (LocalStorage)", "color: #1e40af; font-weight: bold; font-size: 14px;");

class MockChannel {
  private tableName: string;
  private handlers: Array<{ event: string; callback: (payload: any) => void }> = [];

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  on(event: string, config: any, callback: (payload: any) => void) {
    const handler = (e: any) => {
      callback({
        eventType: e.detail.eventType,
        new: e.detail.new,
        old: e.detail.old
      });
    };
    this.handlers.push({ event, callback: handler });
    window.addEventListener(`rt-event-${config.table}`, handler);
    return this;
  }

  subscribe(callback?: (status: string, err?: any) => void) {
    if (callback) {
      setTimeout(() => callback('SUBSCRIBED'), 50);
    }
    return this;
  }

  destroy() {
    this.handlers.forEach(h => {
      window.removeEventListener(`rt-event-${this.tableName}`, h.callback);
    });
  }
}

class MockModifyBuilder {
  private item: any;
  private tableName: string;

  constructor(tableName: string, item: any) {
    this.tableName = tableName;
    this.item = item;
  }

  select(fields?: string) {
    return this;
  }

  async single() {
    const item = Array.isArray(this.item) ? this.item[0] : this.item;
    return { data: item, error: null };
  }

  async then(resolve: any, reject?: any) {
    return resolve({ data: this.item, error: null });
  }
}

class MockQueryBuilder {
  private tableName: string;
  private filters: Array<(row: any) => boolean> = [];
  private orderColumn: string | null = null;
  private orderAscending: boolean = true;
  private limitCount: number | null = null;
  private offset: number = 0;
  private rangeTo: number | null = null;
  private isDelete: boolean = false;
  private fieldsToUpdate: any = null;

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  select(fields?: string) {
    return this;
  }

  eq(column: string, value: any) {
    this.filters.push((row) => {
      return row[column] === value;
    });
    return this;
  }

  ilike(column: string, pattern: string) {
    const cleanPattern = pattern.replace(/%/g, '').toLowerCase();
    this.filters.push((row) => {
      const val = row[column];
      if (typeof val === 'string') {
        return val.toLowerCase().includes(cleanPattern);
      }
      return false;
    });
    return this;
  }

  order(column: string, options?: { ascending: boolean }) {
    this.orderColumn = column;
    this.orderAscending = options ? options.ascending : true;
    return this;
  }

  range(from: number, to: number) {
    this.offset = from;
    this.rangeTo = to;
    return this;
  }

  limit(count: number) {
    this.limitCount = count;
    return this;
  }

  // Action methods
  update(fields: any) {
    this.fieldsToUpdate = fields;
    return this;
  }

  delete() {
    this.isDelete = true;
    return this;
  }

  insert(item: any) {
    const data = this.getData();
    const items = Array.isArray(item) ? item : [item];
    const newItems = items.map((x) => ({
      ...x,
      created_at: x.created_at || new Date().toISOString()
    }));

    // Daily consecutive generator for sales table
    if (this.tableName === 'sales') {
      const today = new Date().toDateString();
      const todaySales = data.filter((s: any) => new Date(Number(s.timestamp)).toDateString() === today);
      let nextDailyId = todaySales.length + 1;
      for (const ni of newItems) {
        ni.daily_id = ni.daily_id || nextDailyId++;
      }
    }

    data.push(...newItems);
    this.saveData(data);

    // Trigger real-time event simulation
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent(`rt-event-${this.tableName}`, { 
        detail: { eventType: 'INSERT', new: newItems[0] } 
      }));
    }, 10);

    return new MockModifyBuilder(this.tableName, Array.isArray(item) ? newItems : newItems[0]);
  }

  upsert(item: any) {
    const data = this.getData();
    const items = Array.isArray(item) ? item : [item];
    const savedItems: any[] = [];

    for (const it of items) {
      const idToFind = it.id;
      const idx = data.findIndex((x: any) => x.id === idToFind);
      if (idx !== -1) {
        const updated = { ...data[idx], ...it, updated_at: new Date().toISOString() };
        data[idx] = updated;
        savedItems.push(updated);
      } else {
        const newItem = {
          ...it,
          created_at: it.created_at || new Date().toISOString()
        };
        data.push(newItem);
        savedItems.push(newItem);
      }
    }

    this.saveData(data);

    // Trigger real-time event simulation
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent(`rt-event-${this.tableName}`, { 
        detail: { eventType: 'UPSERT', new: savedItems[0] } 
      }));
    }, 10);

    return new MockModifyBuilder(this.tableName, Array.isArray(item) ? savedItems : savedItems[0]);
  }

  // Main thenable resolution handler for async/await
  async then(resolve: any, reject?: any) {
    try {
      if (this.isDelete) {
        const result = await this.executeDelete();
        return resolve(result);
      }
      if (this.fieldsToUpdate) {
        const result = await this.executeUpdate();
        return resolve(result);
      }
      const result = await this.executeSelect();
      return resolve(result);
    } catch (e: any) {
      if (reject) return reject(e);
      return resolve({ data: null, error: e });
    }
  }

  async single() {
    const { data } = await this.executeSelect();
    const row = data && data.length > 0 ? data[0] : null;
    return { data: row, error: row ? null : { message: 'No row found', code: 'PGRST116' } };
  }

  private getData(): any[] {
    const key = `nexus_local_${this.tableName}`;
    const raw = localStorage.getItem(key);
    let data = raw ? JSON.parse(raw) : [];

    // Seed: Default Configuration
    if (this.tableName === 'app_settings') {
      const defaultSettings = {
        id: 'config',
        store_name: 'Licorería & Bodega Nexus Premium',
        tax_rate: 0.18,
        enable_tax: true,
        currency_symbol: 'S/.',
        wholesale_password: '1234',
        refund_password: 'admin',
        allow_cashier_inventory: false,
        allow_manual_price_edit: false,
        printer_config: { autoPrint: true, silentPrint: true },
        receipt_config: { showName: true, showAddress: true, showPhone: true, footerMessage: "GRACIAS POR SU COMPRA - LICORERA PREMIUM" }
      };
      if (data.length === 0) {
        data = [defaultSettings];
        localStorage.setItem(key, JSON.stringify(data));
      } else {
        // Auto-migrate to Sol Peruano and 18% tax if old currency is set
        if (data[0] && (data[0].currency_symbol === '$' || data[0].tax_rate === 0.19)) {
          data[0].currency_symbol = 'S/.';
          data[0].tax_rate = 0.18;
          data[0].store_name = 'Licorería & Bodega Nexus Premium';
          localStorage.setItem(key, JSON.stringify(data));
        }
      }
    }

    // Seed: Default Products
    if (this.tableName === 'products') {
      const liquorProducts = [
        { id: 'prod-liq-001', barcode: '7750123456789', name: 'Pisco Portón Mosto Verde Quebranta 750ml', price: 85.00, cost: 65.00, stock: 24, unit: 'u', category: 'Piscos', is_sellable: true, type: 'single' },
        { id: 'prod-liq-002', barcode: '7750123456790', name: 'Pisco Vargas Acholado 750ml', price: 38.00, cost: 28.00, stock: 36, unit: 'u', category: 'Piscos', is_sellable: true, type: 'single' },
        { id: 'prod-liq-003', barcode: '7750123456791', name: 'Ron Cartavio Selecto 5 Años 750ml', price: 42.00, cost: 30.00, stock: 40, unit: 'u', category: 'Rones', is_sellable: true, type: 'single' },
        { id: 'prod-liq-004', barcode: '7750123456792', name: 'Cerveza Pilsen Callao Lata 355ml', price: 5.50, cost: 3.80, stock: 120, unit: 'u', category: 'Cervezas', is_sellable: true, type: 'single' },
        { id: 'prod-liq-005', barcode: '7750123456793', name: 'Cerveza Cusqueña Dorada Botella 330ml', price: 6.50, cost: 4.50, stock: 96, unit: 'u', category: 'Cervezas', is_sellable: true, type: 'single' },
        { id: 'prod-liq-006', barcode: '7750123456794', name: 'Cerveza Cristal Botella 650ml', price: 8.50, cost: 6.00, stock: 80, unit: 'u', category: 'Cervezas', is_sellable: true, type: 'single' },
        { id: 'prod-liq-007', barcode: '7750123456795', name: 'Vino Tabernero Borgoña 750ml', price: 26.00, cost: 18.00, stock: 40, unit: 'u', category: 'Vinos', is_sellable: true, type: 'single' },
        { id: 'prod-liq-008', barcode: '7750123456796', name: 'Vino Santiago Queirolo Borgoña 750ml', price: 24.00, cost: 16.00, stock: 40, unit: 'u', category: 'Vinos', is_sellable: true, type: 'single' },
        { id: 'prod-liq-009', barcode: '7750123456797', name: 'Evervess Ginger Ale 1.5L', price: 7.50, cost: 5.00, stock: 50, unit: 'u', category: 'Refrescos', is_sellable: true, type: 'single' },
        { id: 'prod-liq-010', barcode: '7750123456798', name: 'Hielo en Cubos Bolsa 5kg', price: 10.00, cost: 4.50, stock: 30, unit: 'u', category: 'Mezcladores e Insumos', is_sellable: true, type: 'single' }
      ];

      // Auto-migrate to Peruvian products if the local storage contains old Colombian products (e.g., Antioqueño)
      const hasColombianProducts = data.some((p: any) => p.name && (p.name.includes('Antioqueño') || p.name.includes('Medellín') || p.price > 1000));
      
      if (data.length === 0 || hasColombianProducts) {
        data = liquorProducts;
        localStorage.setItem(key, JSON.stringify(data));
      } else {
        let updated = [...data];
        let changed = false;
        for (const liq of liquorProducts) {
          if (!updated.some((p: any) => p.barcode === liq.barcode || p.name === liq.name)) {
            updated.push(liq);
            changed = true;
          }
        }
        if (changed) {
          data = updated;
          localStorage.setItem(key, JSON.stringify(data));
        }
      }
    }

    // Seed: Default Users/Profiles
    if (this.tableName === 'profiles' && data.length === 0) {
      const defaultProfiles = [
        { id: 'usr-admin-1234', email: 'admin@nexus.com', name: 'Administrador Nexus', role: 'admin' },
        { id: 'usr-cashier-5678', email: 'cajero@nexus.com', name: 'Cajero Principal', role: 'cashier' }
      ];
      data = defaultProfiles;
      localStorage.setItem(key, JSON.stringify(data));
    }

    return data;
  }

  private saveData(data: any[]) {
    const key = `nexus_local_${this.tableName}`;
    localStorage.setItem(key, JSON.stringify(data));
  }

  private async executeSelect() {
    let data = this.getData();

    // Appy filters
    for (const filter of this.filters) {
      data = data.filter(filter);
    }

    // Apply sorting
    if (this.orderColumn) {
      const col = this.orderColumn;
      const asc = this.orderAscending;
      data.sort((a: any, b: any) => {
        const valA = a[col];
        const valB = b[col];
        if (valA === valB) return 0;
        if (valA === undefined || valA === null) return 1;
        if (valB === undefined || valB === null) return -1;
        if (typeof valA === 'string' && typeof valB === 'string') {
          return asc ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        return asc ? (valA < valB ? -1 : 1) : (valA > valB ? -1 : 1);
      });
    }

    // Apply paging / range
    if (this.offset > 0 || this.rangeTo !== null) {
      const to = this.rangeTo !== null ? this.rangeTo + 1 : data.length;
      data = data.slice(this.offset, to);
    }

    // Apply query limit
    if (this.limitCount !== null) {
      data = data.slice(0, this.limitCount);
    }

    return { data, error: null };
  }

  private async executeUpdate() {
    const allData = this.getData();
    let dataToUpdate = [...allData];

    for (const filter of this.filters) {
      dataToUpdate = dataToUpdate.filter(filter);
    }

    const idsToUpdate = new Set(dataToUpdate.map(x => x.id));
    const updatedRows: any[] = [];

    const newAllData = allData.map(row => {
      if (idsToUpdate.has(row.id)) {
        const updated = { ...row, ...this.fieldsToUpdate, updated_at: new Date().toISOString() };
        updatedRows.push(updated);
        return updated;
      }
      return row;
    });

    this.saveData(newAllData);

    setTimeout(() => {
      window.dispatchEvent(new CustomEvent(`rt-event-${this.tableName}`, { 
        detail: { eventType: 'UPDATE', new: updatedRows[0] } 
      }));
    }, 10);

    return { data: updatedRows, error: null };
  }

  private async executeDelete() {
    const allData = this.getData();
    let dataToDelete = [...allData];

    for (const filter of this.filters) {
      dataToDelete = dataToDelete.filter(filter);
    }

    const idsToDelete = new Set(dataToDelete.map(x => x.id));
    const newAllData = allData.filter(row => !idsToDelete.has(row.id));

    this.saveData(newAllData);

    setTimeout(() => {
      window.dispatchEvent(new CustomEvent(`rt-event-${this.tableName}`, { 
        detail: { eventType: 'DELETE', old: dataToDelete[0] } 
      }));
    }, 10);

    return { data: dataToDelete, error: null };
  }
}

// Emulated Supabase client
export const supabase: any = {
  auth: {
    async getSession() {
      const activeSessionRaw = localStorage.getItem('nexus_active_session');
      if (activeSessionRaw) {
        try {
          const session = JSON.parse(activeSessionRaw);
          return { data: { session }, error: null };
        } catch {
          return { data: { session: null }, error: null };
        }
      }
      return { data: { session: null }, error: null };
    },

    async signInWithPassword({ email, password }: any) {
      const emailLower = email.toLowerCase().trim();
      let role = 'cashier';
      let name = 'Cajero';
      let userId = 'usr-cashier-5678';

      // Simple credential routing
      if (emailLower.includes('admin') || emailLower === 'mv5118245@gmail.com') {
        role = 'admin';
        name = 'Administrador';
        userId = 'usr-admin-1234';
      }

      const session = {
        id: 'mock-session-id-' + Math.random(),
        user: {
          id: userId,
          email: emailLower,
          user_metadata: { name },
          created_at: new Date().toISOString()
        }
      };

      // Fetch or seed profile locally
      const key = 'nexus_local_profiles';
      const raw = localStorage.getItem(key);
      const profiles = raw ? JSON.parse(raw) : [];
      let profile = profiles.find((p: any) => p.email === emailLower);

      if (!profile) {
        profile = { id: userId, email: emailLower, name, role };
        profiles.push(profile);
        localStorage.setItem(key, JSON.stringify(profiles));
      } else {
        userId = profile.id;
        name = profile.name;
        role = profile.role;
        session.user.id = userId;
        session.user.user_metadata = { name };
      }

      localStorage.setItem('nexus_active_session', JSON.stringify(session));
      localStorage.setItem(`nexus_user_role_${userId}`, role);

      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('nexus-auth-change', { 
          detail: { event: 'SIGNED_IN', session } 
        }));
      }, 10);

      return { data: { session }, error: null };
    },

    async signOut() {
      localStorage.removeItem('nexus_active_session');
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('nexus-auth-change', { 
          detail: { event: 'SIGNED_OUT', session: null } 
        }));
      }, 10);
      return { error: null };
    },

    onAuthStateChange(callback: (event: string, session: any) => void) {
      const handler = (e: any) => {
        callback(e.detail.event, e.detail.session);
      };
      window.addEventListener('nexus-auth-change', handler);

      return {
        data: {
          subscription: {
            unsubscribe() {
              window.removeEventListener('nexus-auth-change', handler);
            }
          }
        }
      };
    }
  },

  from(tableName: string) {
    return new MockQueryBuilder(tableName);
  },

  channels: new Map<string, MockChannel>(),

  channel(name: string) {
    const ch = new MockChannel(name);
    this.channels.set(name, ch);
    return ch;
  },

  removeChannel(channel: any) {
    if (channel && typeof channel.destroy === 'function') {
      channel.destroy();
    }
    for (const [key, ch] of this.channels.entries()) {
      if (ch === channel) {
        ch.destroy();
        this.channels.delete(key);
        break;
      }
    }
  },

  storage: {
    from(bucketName: string) {
      return {
        async upload(path: string, file: File) {
          return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const dataUrl = reader.result as string;
              localStorage.setItem(`nexus_logo_${path}`, dataUrl);
              resolve({ data: { path }, error: null });
            };
            reader.onerror = () => {
              resolve({ data: null, error: { message: 'Failed to read file local base64' } });
            };
            reader.readAsDataURL(file);
          });
        },
        getPublicUrl(path: string) {
          const localUrl = localStorage.getItem(`nexus_logo_${path}`);
          return { data: { publicUrl: localUrl || '/logo.svg' } };
        }
      };
    }
  }
};
