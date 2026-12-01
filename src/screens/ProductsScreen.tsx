import React, { useEffect, useState } from "react";
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, addDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, Package, Pencil, X, Check } from "lucide-react";
import { toast } from "sonner";

export default function ProductsScreen() {
  const { user, settings } = useAuth();
  const currencySymbol = settings?.currency?.match(/\((.*?)\)/)?.[1] || "$";
  const [products, setProducts] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [type, setType] = useState("Product");
  const [category, setCategory] = useState("");
  const [sku, setSku] = useState("");
  const [stock, setStock] = useState("");
  const [description, setDescription] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editSku, setEditSku] = useState("");
  const [editStock, setEditStock] = useState("");
  const [editDescription, setEditDescription] = useState("");

  useEffect(() => {
     if (!user) return;
     const q = query(collection(db, 'organizations', user!.orgCode, 'products'));
     const unsub = onSnapshot(q, (snap) => {
         setProducts(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
     });
     return () => unsub();
  }, [user]);

  const handleAdd = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
          await addDoc(collection(db, 'organizations', user!.orgCode, 'products'), {
              name,
              price: parseFloat(price),
              type,
              category,
              sku,
              stock: stock ? parseInt(stock) : null,
              description,
              createdAt: new Date().toISOString()
          });
          setName("");
          setPrice("");
          setCategory("");
          setSku("");
          setStock("");
          setDescription("");
          toast.success(`Catalog updated`);
      } catch(e: any) {
          toast.error(e.message || `Error adding product`);
      }
  };

  const deleteProduct = async (id: string) => {
      try {
          await deleteDoc(doc(db, 'organizations', user!.orgCode, 'products', id));
          toast.success("Item deleted");
      } catch(e: any) {
          toast.error("Permission denied");
      }
  };

  const startEdit = (p: any) => {
      setEditingId(p.id);
      setEditName(p.name);
      setEditPrice(p.price.toString());
      setEditCategory(p.category || "");
      setEditSku(p.sku || "");
      setEditStock(p.stock?.toString() || "");
      setEditDescription(p.description || "");
  };

  const saveEdit = async (id: string) => {
      try {
          await updateDoc(doc(db, 'organizations', user!.orgCode, 'products', id), {
              name: editName,
              price: parseFloat(editPrice),
              category: editCategory,
              sku: editSku,
              stock: editStock ? parseInt(editStock) : null,
              description: editDescription
          });
          toast.success("Item updated");
          setEditingId(null);
      } catch(e: any) {
          toast.error("Failed to update item");
      }
  };

  return (
      <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">Products & Services</h1>
            <p className="text-slate-400">Manage catalog offerings and pricing details.</p>
          </div>

          {['admin', 'super_admin'].includes(user?.role as string) && (
              <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6">
                  <form onSubmit={handleAdd} className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                          <div className="space-y-2 md:col-span-2">
                               <label className="text-[10px] font-bold text-slate-500 uppercase">Item Name</label>
                               <Input value={name} onChange={e => setName(e.target.value)} required className="bg-slate-900 border-slate-800/60 text-slate-200" placeholder="e.g. Enterprise License" />
                          </div>
                          <div className="space-y-2">
                               <label className="text-[10px] font-bold text-slate-500 uppercase">Price ({currencySymbol})</label>
                               <Input type="number" step="0.01" value={price} onChange={e => setPrice(e.target.value)} required className="bg-slate-900 border-slate-800/60 text-slate-200" placeholder="0.00" />
                          </div>
                          <div className="space-y-2">
                               <label className="text-[10px] font-bold text-slate-500 uppercase">Type</label>
                               <select value={type} onChange={e => setType(e.target.value)} className="w-full bg-slate-900 border border-slate-800/60 text-sm text-slate-200 focus-visible:ring-indigo-500 p-2 rounded-lg h-10 outline-none">
                                   <option value="Product">Product</option>
                                   <option value="Service">Service</option>
                                   <option value="Subscription">Subscription</option>
                               </select>
                          </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                          <div className="space-y-2 md:col-span-1">
                               <label className="text-[10px] font-bold text-slate-500 uppercase">Range / Category</label>
                               <Input value={category} onChange={e => setCategory(e.target.value)} className="bg-slate-900 border-slate-800/60 text-slate-200" placeholder="e.g. Beverages" />
                          </div>
                          <div className="space-y-2 md:col-span-1">
                               <label className="text-[10px] font-bold text-slate-500 uppercase">SKU / Model #</label>
                               <Input value={sku} onChange={e => setSku(e.target.value)} className="bg-slate-900 border-slate-800/60 text-slate-200" placeholder="e.g. B-101" />
                          </div>
                          <div className="space-y-2 md:col-span-1">
                               <label className="text-[10px] font-bold text-slate-500 uppercase">Stock Level</label>
                               <Input type="number" value={stock} onChange={e => setStock(e.target.value)} className="bg-slate-900 border-slate-800/60 text-slate-200" placeholder="e.g. 50" />
                          </div>
                          <div className="flex items-end md:col-span-1">
                              <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500 h-10 w-full"><Plus className="w-4 h-4 mr-2" /> Add Item</Button>
                          </div>
                      </div>
                      <div className="space-y-2">
                           <label className="text-[10px] font-bold text-slate-500 uppercase">Description / Notes</label>
                           <Input value={description} onChange={e => setDescription(e.target.value)} className="bg-slate-900 border-slate-800/60 text-slate-200" placeholder="Optional details..." />
                      </div>
                  </form>
              </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {products.map(p => (
                  <div key={p.id} className="bg-[#0a0c14] border border-slate-800/60 rounded-2xl p-5 hover:border-slate-700/80 transition-colors flex flex-col relative overflow-hidden group">
                      <div className="absolute -right-4 -top-4 text-slate-800/20 group-hover:text-indigo-500/10 transition-colors pointer-events-none">
                          <Package className="w-32 h-32" />
                      </div>
                      
                      <div className="relative z-10 flex flex-col h-full">
                          <div className="flex justify-between items-start mb-4">
                              <span className="bg-indigo-500/10 text-indigo-400 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md border border-indigo-500/20">
                                  {p.type}
                              </span>
                              {user?.role === 'admin' && editingId !== p.id && (
                                  <div className="flex gap-2">
                                      <button onClick={() => startEdit(p)} className="text-slate-500 hover:text-indigo-400"><Pencil className="w-4 h-4" /></button>
                                      <button onClick={() => deleteProduct(p.id)} className="text-slate-500 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
                                  </div>
                              )}
                              {user?.role === 'admin' && editingId === p.id && (
                                  <div className="flex gap-2">
                                      <button onClick={() => saveEdit(p.id)} className="text-emerald-500 hover:text-emerald-400"><Check className="w-4 h-4" /></button>
                                      <button onClick={() => setEditingId(null)} className="text-slate-500 hover:text-red-400"><X className="w-4 h-4" /></button>
                                  </div>
                              )}
                          </div>
                          
                          {editingId === p.id ? (
                              <div className="space-y-3 mt-auto">
                                  <Input value={editName} onChange={e => setEditName(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-sm text-slate-200 font-bold" title="Product Name" />
                                  <Input type="number" step="0.01" value={editPrice} onChange={e => setEditPrice(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-sm text-white font-black" placeholder="Price" title="Price" />
                                  <div className="flex gap-2">
                                      <Input value={editCategory} onChange={e => setEditCategory(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-xs text-slate-200" placeholder="Category" title="Category" />
                                      <Input value={editSku} onChange={e => setEditSku(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-xs text-slate-200" placeholder="SKU" title="SKU" />
                                  </div>
                                  <Input value={editDescription} onChange={e => setEditDescription(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-xs text-slate-200" placeholder="Description" title="Description" />
                                  <Input type="number" value={editStock} onChange={e => setEditStock(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-xs text-slate-200" placeholder="Stock Level" title="Stock Level" />
                              </div>
                          ) : (
                              <>
                                  <h4 className="text-lg font-bold text-slate-200 mb-1 leading-tight">{p.name}</h4>
                                  <div className="mt-auto pt-4 border-t border-slate-800/60">
                                       {(p.category || p.sku) && (
                                           <div className="flex flex-wrap gap-2 mb-3">
                                               {p.category && <span className="bg-slate-800 text-slate-300 text-[10px] px-2 py-1 rounded">📂 {p.category}</span>}
                                               {p.sku && <span className="bg-slate-800 text-slate-300 text-[10px] px-2 py-1 rounded">🏷 {p.sku}</span>}
                                           </div>
                                       )}
                                       {p.description && <p className="text-xs text-slate-400 mb-3 line-clamp-2">{p.description}</p>}
                                       
                                       <div className="flex items-end justify-between">
                                           {(user?.role === 'admin' || user?.role === 'finance') ? (
                                               <span className="text-2xl font-black text-white">{currencySymbol}{p.price?.toFixed(2)}</span>
                                           ) : (
                                               <span className="text-sm font-medium text-slate-500 italic">Price hidden</span>
                                           )}
                                           
                                           {p.stock !== null && p.stock !== undefined && (
                                               <span className="text-[10px] uppercase font-bold tracking-widest text-indigo-400">Stock: {p.stock}</span>
                                           )}
                                       </div>
                                  </div>
                              </>
                          )}
                      </div>
                  </div>
              ))}
              {products.length === 0 && <p className="text-sm text-slate-500 col-span-full">No products in catalog.</p>}
          </div>
      </div>
  );
}
