import React, { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { insertRow, subscribeToOrgTable } from "../lib/data";

export default function ProductsScreen() {
  const { user } = useAuth();
  const [products, setProducts] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");

  useEffect(() => {
    if (!user) return;
    return subscribeToOrgTable("products", user.orgId, setProducts);
  }, [user]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await insertRow("products", {
        organization_id: user.orgId,
        name,
        price: parseFloat(price) || 0,
      });
      setName("");
      setPrice("");
      toast.success("Product added");
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">Products</h1>
      <form onSubmit={add} className="flex gap-2 flex-wrap">
        <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Name" className="bg-slate-900 border-slate-800 text-slate-200 max-w-xs" />
        <Input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price" className="bg-slate-900 border-slate-800 text-slate-200 max-w-[120px]" />
        <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500">
          <Plus className="w-4 h-4 mr-2" /> Add
        </Button>
      </form>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {products.map((p) => (
          <div key={p.id} className="bg-[#0a0c14] border border-slate-800/60 rounded-2xl p-5">
            <p className="font-bold text-slate-200">{p.name}</p>
            <p className="text-indigo-300 text-sm mt-1">{Number(p.price).toFixed(2)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
