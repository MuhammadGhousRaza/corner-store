import { useEffect, useState } from "react";
import {
  useCreateOrderMutation,
  useCreateProductMutation,
  useDeleteProductMutation,
  useGetOrdersQuery,
  useGetProductsQuery,
  useUpdateProductMutation
} from "./store.js";
import { supabase } from "./supabase.js";

const emptyProduct = { name: "", description: "", price: "", imageUrl: "" };
const formatPrice = (price) => new Intl.NumberFormat("en-PK", {
  style: "currency",
  currency: "PKR",
  currencyDisplay: "code",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
}).format(Number(price));

function errorMessage(error) {
  return error?.data?.error ?? error?.message ?? "Something went wrong. Please try again.";
}

function LoginPage({ onLoginSuccess }) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    const result = mode === "signin"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });

    if (result.error) {
      setError(result.error.message);
    } else if (mode === "signup" && !result.data.session) {
      setMessage("Email confirmation is enabled in Supabase. Turn it off to allow sign-in without email verification.");
    } else {
      onLoginSuccess();
    }
  }

  return (
    <main className="login-page">
      <a className="brand login-brand" href="/">
        <span className="brand-mark">C</span>
        <span>corner<span className="brand-light">store</span></span>
      </a>
      <section className="login-card">
        <p className="eyebrow">WELCOME TO CORNER STORE</p>
        <h1>{mode === "signin" ? "Welcome back." : "Create your account."}</h1>
        <p className="login-description">
          {mode === "signin" ? "Sign in to continue shopping." : "Create an account to start shopping."}
        </p>
        <form className="login-form" onSubmit={submit}>
          <label>Email
            <input
              autoComplete="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>Password
            <input
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              type="password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={6}
              required
            />
          </label>
          <button className="button button-dark full-button" type="submit">
            {mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>
        {message && <p className="form-message login-message">{message}</p>}
        {error && <p className="form-error">{error}</p>}
        <p className="login-switch">
          {mode === "signin" ? "Need a new account?" : "Already have an account?"}
          {" "}
          <button
            className="text-button"
            type="button"
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError("");
              setMessage("");
            }}
          >
            {mode === "signin" ? "Sign up" : "Sign in"}
          </button>
        </p>
        <a className="back-to-shop" href="/">← Back to products</a>
      </section>
    </main>
  );
}

function App() {
  const [session, setSession] = useState(null);
  const [isLoginPage, setIsLoginPage] = useState(window.location.pathname === "/login");
  const [cart, setCart] = useState([]);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const { data: products = [], isLoading, error: productsError } = useGetProductsQuery();
  const { data: orders = [] } = useGetOrdersQuery(undefined, { skip: !session });
  const [createProduct, createState] = useCreateProductMutation();
  const [updateProduct, updateState] = useUpdateProductMutation();
  const [deleteProduct] = useDeleteProductMutation();
  const [createOrder, orderState] = useCreateOrderMutation();

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setFormError(error.message);
      setSession(data.session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setFormError("");
    });
    const handlePopState = () => setIsLoginPage(window.location.pathname === "/login");
    window.addEventListener("popstate", handlePopState);
    return () => {
      subscription.unsubscribe();
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  useEffect(() => {
    if (session && isLoginPage) {
      window.history.replaceState({}, "", "/");
      setIsLoginPage(false);
    }
  }, [session, isLoginPage]);

  function goToStore() {
    window.history.replaceState({}, "", "/");
    setIsLoginPage(false);
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) setFormError(error.message);
  }

  function addToCart(product) {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      return existing
        ? current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
        : [...current, { ...product, quantity: 1 }];
    });
    setNotice(`${product.name} added to your cart.`);
  }

  function changeQuantity(productId, delta) {
    setCart((current) => current
      .map((item) => item.id === productId ? { ...item, quantity: item.quantity + delta } : item)
      .filter((item) => item.quantity > 0));
  }

  async function saveProduct(event) {
    event.preventDefault();
    setFormError("");
    setNotice("");
    const payload = { ...productForm, price: Number(productForm.price) };
    try {
      if (editingId) {
        await updateProduct({ id: editingId, ...payload }).unwrap();
        setNotice("Product updated.");
      } else {
        await createProduct(payload).unwrap();
        setNotice("Product added.");
      }
      setProductForm(emptyProduct);
      setEditingId(null);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  function startEditing(product) {
    setEditingId(product.id);
    setProductForm({
      name: product.name,
      description: product.description,
      price: String(product.price),
      imageUrl: product.image_url
    });
    setFormError("");
  }

  async function removeProduct(productId) {
    setFormError("");
    try {
      await deleteProduct(productId).unwrap();
      setNotice("Product deleted.");
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  async function checkout() {
    setFormError("");
    setNotice("");
    try {
      await createOrder({
        items: cart.map(({ id, quantity }) => ({ productId: id, quantity }))
      }).unwrap();
      setCart([]);
      setNotice("Order placed. You can view it in your account.");
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  const cartTotal = cart.reduce((total, item) => total + Number(item.price) * item.quantity, 0);
  const isSaving = createState.isLoading || updateState.isLoading;

  if (isLoginPage) {
    if (!session) {
      return <LoginPage onLoginSuccess={goToStore} />;
    }
  }

  return (
    <div className="page-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Corner Store home">
          <span className="brand-mark">C</span>
          <span>corner<span className="brand-light">store</span></span>
        </a>
        <div className="topbar-right">
          <a className="cart-link" href="#cart">Cart <span>{cart.reduce((sum, item) => sum + item.quantity, 0)}</span></a>
          {session ? (
            <div className="account">
              <span className="account-email">{session.user.email}</span>
              <button className="button button-quiet" onClick={signOut}>Sign out</button>
            </div>
          ) : <a className="button button-dark auth-entry" href="/login">Sign in</a>}
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">THOUGHTFULLY CHOSEN GOODS</p>
            <h1>Everyday essentials, <em>made special.</em></h1>
            <p className="hero-description">
              Your favorite things, all in one place. Explore our collection.
            </p>
            <a className="button button-dark hero-button" href="#products">Shop collection <span>↘</span></a>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-sun" />
            <div className="art-vase"><span /></div>
            <div className="art-leaf leaf-one" />
            <div className="art-leaf leaf-two" />
            <div className="art-pedestal" />
            <span className="art-caption">OBJECTS FOR SLOWER DAYS</span>
          </div>
        </section>

        <div className="benefits" aria-label="Store benefits">
          <span>✳ Carefully selected goods</span>
          <span>✳ Simple, secure checkout</span>
          <span>✳ Made for everyday living</span>
        </div>

        {(notice || formError) && (
          <div className={`site-message ${formError ? "site-message-error" : ""}`} role="status">
            {formError || notice}
            <button aria-label="Dismiss message" onClick={() => { setNotice(""); setFormError(""); }}>×</button>
          </div>
        )}

        <section className="section" id="products">
          <div className="section-heading">
            <div>
              <p className="eyebrow">THE COLLECTION</p>
              <h2>Good things, <em>every day.</em></h2>
            </div>
            <span className="section-count">{products.length} PRODUCTS</span>
          </div>

          {isLoading && <p className="empty-state">Loading products...</p>}
          {productsError && <p className="form-error">{errorMessage(productsError)}</p>}
          {!isLoading && !productsError && products.length === 0 && (
            <p className="empty-state">No products yet. Sign in to add the first product.</p>
          )}
          <div className="product-grid">
            {products.map((product, index) => (
              <article className="product-card" key={product.id}>
                <div className={`product-image product-tone-${index % 4}`}>
                  {product.image_url
                    ? <img src={product.image_url} alt={product.name} loading="lazy" />
                    : <span className="product-placeholder" aria-hidden="true">{product.name.slice(0, 1).toUpperCase()}</span>}
                  <button className="add-button" onClick={() => addToCart(product)} aria-label={`Add ${product.name} to cart`}>+</button>
                </div>
                <div className="product-info">
                  <div>
                    <h3>{product.name}</h3>
                    <p>{product.description || "Everyday essential"}</p>
                  </div>
                  <strong>{formatPrice(product.price)}</strong>
                </div>
                {session?.user.id === product.owner_id && (
                  <div className="product-actions">
                    <button className="text-button" onClick={() => startEditing(product)}>Edit</button>
                    <button className="text-button danger-text" onClick={() => removeProduct(product.id)}>Delete</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>

        <section className="commerce-grid">
          <section className="panel" id="cart">
            <div className="panel-heading">
              <div><p className="eyebrow">YOUR SELECTION</p><h2>Shopping cart</h2></div>
              <span className="section-count">{cart.length} ITEMS</span>
            </div>
            {cart.length === 0 ? <p className="muted-copy">Your cart is empty.</p> : (
              <>
                <div className="cart-items">
                  {cart.map((item) => (
                    <div className="cart-item" key={item.id}>
                      <div><strong>{item.name}</strong><span>{formatPrice(item.price)} each</span></div>
                      <div className="quantity-control">
                        <button aria-label={`Remove one ${item.name}`} onClick={() => changeQuantity(item.id, -1)}>−</button>
                        <span>{item.quantity}</span>
                        <button aria-label={`Add one ${item.name}`} onClick={() => changeQuantity(item.id, 1)}>+</button>
                      </div>
                      <strong>{formatPrice(Number(item.price) * item.quantity)}</strong>
                    </div>
                  ))}
                </div>
                <div className="cart-total"><span>Total</span><strong>{formatPrice(cartTotal)}</strong></div>
                <button className="button button-dark full-button" onClick={checkout} disabled={!session || orderState.isLoading}>
                  {!session ? "Sign in to place your order" : orderState.isLoading ? "Placing order..." : "Place order"}
                </button>
                <p className="helper-text">This demo does not include a payment gateway.</p>
              </>
            )}
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div><p className="eyebrow">SELL SOMETHING</p><h2>{editingId ? "Edit product" : "Add a product"}</h2></div>
            </div>
            {!session ? <p className="muted-copy">Sign in to manage products.</p> : (
              <form className="product-form" onSubmit={saveProduct}>
                <label>Product name<input value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} maxLength={120} required /></label>
                <label>Description<textarea value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} maxLength={2000} rows={3} /></label>
                <label>Price (PKR)<input type="number" value={productForm.price} onChange={(event) => setProductForm({ ...productForm, price: event.target.value })} min="0" step="0.01" required /></label>
                <label>Image URL<input type="url" value={productForm.imageUrl} onChange={(event) => setProductForm({ ...productForm, imageUrl: event.target.value })} placeholder="https://..." /></label>
                <div className="form-actions">
                  <button className="button button-dark" type="submit" disabled={isSaving}>{isSaving ? "Saving..." : editingId ? "Save changes" : "Add product"}</button>
                  {editingId && <button className="button button-quiet" type="button" onClick={() => { setEditingId(null); setProductForm(emptyProduct); }}>Cancel</button>}
                </div>
              </form>
            )}
          </section>
        </section>

        {session && (
          <section className="section orders-section">
            <div className="section-heading">
              <div><p className="eyebrow">YOUR ACCOUNT</p><h2>Recent orders</h2></div>
            </div>
            {orders.length === 0 ? <p className="muted-copy">Your orders will appear here.</p> : (
              <div className="order-list">
                {orders.map((order) => (
                  <article className="order-card" key={order.id}>
                    <div><strong>Order {order.id.slice(0, 8)}</strong><span>{new Date(order.created_at).toLocaleDateString()}</span></div>
                    <div className="order-lines">
                      {order.order_items.map((item) => (
                        <span key={item.id}>{item.product_name} × {item.quantity}</span>
                      ))}
                    </div>
                    <strong>{formatPrice(order.total)}</strong>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="footer">
        <a className="brand" href="#"><span className="brand-mark">C</span><span>corner<span className="brand-light">store</span></span></a>
        <span>Everyday objects, thoughtfully chosen.</span>
        <span>Built with care · 2026</span>
      </footer>
    </div>
  );
}

export default App;
