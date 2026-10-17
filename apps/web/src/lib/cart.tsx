"use client";

import { type CartLineInput, cartLinesInput, MAX_LINE_QUANTITY } from "@medistore/validators";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, use, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, apiErrorMessage } from "./api";
import { authClient } from "./auth-client";
import type { Cart } from "./types";

// Signed-in users have a server cart. Guests keep { productId, quantity } lines in
// localStorage, priced through POST /cart/preview, and merged into the server cart
// as soon as they sign in.

const STORAGE_KEY = "medistore.cart";

function readGuestCart(): CartLineInput[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = cartLinesInput.shape.items.safeParse(raw ? JSON.parse(raw) : []);
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

function writeGuestCart(lines: CartLineInput[]) {
  try {
    if (lines.length === 0) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Storage blocked (private mode): the guest cart just won't persist.
  }
}

function useSignedIn() {
  const { data, isPending } = authClient.useSession();
  return { signedIn: Boolean(data), ready: !isPending };
}

const cartKey = (signedIn: boolean) => ["cart", signedIn ? "user" : "guest"] as const;

async function fetchCart(signedIn: boolean): Promise<Cart> {
  const { data, error } = signedIn
    ? await api.GET("/api/v1/cart")
    : await api.POST("/api/v1/cart/preview", { body: { items: readGuestCart() } });
  if (!data) throw new Error(apiErrorMessage(error, "Could not load your cart"));
  return data;
}

export function useCart() {
  const { signedIn, ready } = useSignedIn();
  return useQuery({
    queryKey: cartKey(signedIn),
    queryFn: () => fetchCart(signedIn),
    enabled: ready,
    staleTime: 10_000,
  });
}

type CartChange =
  | { type: "add"; productId: string; quantity: number }
  | { type: "set"; productId: string; quantity: number }
  | { type: "remove"; productId: string };

export function useCartActions() {
  const queryClient = useQueryClient();
  const { signedIn } = useSignedIn();
  const { setOpen } = useCartDrawer();

  const mutation = useMutation({
    mutationFn: async (change: CartChange): Promise<Cart> => {
      if (!signedIn) {
        writeGuestCart(applyToGuestCart(readGuestCart(), change));
        return fetchCart(false);
      }
      const productId = change.productId;
      const { data, error } =
        change.type === "add"
          ? await api.POST("/api/v1/cart/items", {
              body: { productId, quantity: change.quantity },
            })
          : change.type === "set"
            ? await api.PUT("/api/v1/cart/items/{productId}", {
                params: { path: { productId } },
                body: { quantity: change.quantity },
              })
            : await api.DELETE("/api/v1/cart/items/{productId}", {
                params: { path: { productId } },
              });
      if (!data) throw new Error(apiErrorMessage(error, "Could not update your cart"));
      return data;
    },
    onSuccess: (cart, change) => {
      queryClient.setQueryData(cartKey(signedIn), cart);
      if (change.type === "add") {
        toast.success("Added to cart");
        setOpen(true);
      }
    },
    onError: (error) => toast.error(error.message),
  });

  return {
    add: (productId: string, quantity = 1) => mutation.mutate({ type: "add", productId, quantity }),
    setQuantity: (productId: string, quantity: number) =>
      mutation.mutate({ type: "set", productId, quantity }),
    remove: (productId: string) => mutation.mutate({ type: "remove", productId }),
    pending: mutation.isPending,
  };
}

function applyToGuestCart(lines: CartLineInput[], change: CartChange): CartLineInput[] {
  const rest = lines.filter((line) => line.productId !== change.productId);
  if (change.type === "remove") return rest;
  const current = lines.find((line) => line.productId === change.productId)?.quantity ?? 0;
  const quantity = Math.min(
    change.type === "add" ? current + change.quantity : change.quantity,
    MAX_LINE_QUANTITY,
  );
  return current
    ? lines.map((l) => (l.productId === change.productId ? { ...l, quantity } : l))
    : [...rest, { productId: change.productId, quantity }];
}

/** Call after placing an order: the server has emptied the cart. */
export function useResetCart() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["cart"] });
}

// ─── Drawer state + login merge ──────────────────────────────────────────────

const CartDrawerContext = createContext<{ open: boolean; setOpen: (open: boolean) => void }>({
  open: false,
  setOpen: () => {},
});

export function useCartDrawer() {
  return use(CartDrawerContext);
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <CartDrawerContext value={{ open, setOpen }}>
      <GuestCartMerge />
      {children}
    </CartDrawerContext>
  );
}

/** Moves the guest cart into the server cart once the visitor is signed in. */
function GuestCartMerge() {
  const queryClient = useQueryClient();
  const { signedIn } = useSignedIn();
  const merging = useRef(false);

  useEffect(() => {
    if (!signedIn || merging.current) return;
    const items = readGuestCart();
    if (items.length === 0) return;
    merging.current = true;
    void api
      .POST("/api/v1/cart/merge", { body: { items } })
      .then(({ data }) => {
        if (!data) return;
        writeGuestCart([]);
        queryClient.setQueryData(cartKey(true), data);
      })
      .finally(() => {
        merging.current = false;
      });
  }, [signedIn, queryClient]);

  return null;
}
