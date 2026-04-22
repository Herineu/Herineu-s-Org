import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export type UserRole = 'admin' | 'operador';

export interface UserProfile {
  uid: string;
  email: string;
  role: UserRole;
  name: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact: string;
  email: string;
  address: string;
  updatedAt: any;
}

export interface Warehouse {
  id: string;
  name: string;
  location: string;
  type: 'armazem' | 'loja' | 'deposito';
  updatedAt: any;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  quantity: number;
  price: number; // Sale price (keeping for compatibility)
  costPrice: number; // Purchase price
  salePrice: number; // Sell price
  minStock: number;
  maxStock: number;
  supplierId?: string;
  warehouseId?: string; // Multi-armazém link
  updatedAt: any;
}

export interface Movement {
  id: string;
  productId: string;
  productName: string;
  type: 'IN' | 'OUT';
  reason?: 'venda' | 'perda' | 'ajuste' | 'estoque_inicial';
  quantity: number;
  userId: string;
  userName: string;
  timestamp: any;
  note: string;
}
