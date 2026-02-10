
import React, { useState, useEffect, useMemo } from 'react';
import { Role, User, Product, CartItem, Order, OrderStatus } from './types';
import { INITIAL_PRODUCTS, CATEGORIES } from './constants';
import UserDashboard from './components/UserDashboard';
import AdminDashboard from './components/AdminDashboard';
import Login from './components/Login';
import Navbar from './components/Navbar';

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<Record<string, number>>({});
  const [categoriesList, setCategoriesList] = useState<any[]>([]); // For dropdown
  const [activeTab, setActiveTab] = useState<'home' | 'orders' | 'profile' | 'addresses' | 'admin-inventory' | 'admin-analytics' | 'admin-orders' | 'admin-users' | 'admin-addresses' | 'admin-settings' | 'admin-profile'>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Admin State
  const [adminUsers, setAdminUsers] = useState<User[]>([]);
  const [adminAddresses, setAdminAddresses] = useState<any[]>([]);


  // Check for saved authentication on app load
  useEffect(() => {
    const savedUser = localStorage.getItem('currentUser');
    const savedToken = localStorage.getItem('authToken');

    if (savedUser && savedToken) {
      try {
        const user = JSON.parse(savedUser);
        setCurrentUser(user);
        setActiveTab(user.role === Role.ADMIN ? 'admin-analytics' : 'home');
      } catch (error) {
        console.error('Failed to parse saved user:', error);
        localStorage.removeItem('currentUser');
        localStorage.removeItem('authToken');
      }
    }
    setLoading(false);
  }, []);

  // Fetch Admin Data
  useEffect(() => {
    if (currentUser && currentUser.role === Role.ADMIN) {
      const token = localStorage.getItem('authToken');

      // Fetch All Users
      fetch('http://localhost:5001/api/users', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => {
          if (data.success) setAdminUsers(data.users);
        })
        .catch(err => console.error('Failed to fetch users:', err));
    }
  }, [currentUser, activeTab]);

  // Fetch products from backend
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch('http://localhost:5001/api/products');
        if (response.ok) {
          const data = await response.json();
          // Convert backend product format to frontend format
          const formattedProducts = data.products.map((p: any) => ({
            id: p.id.toString(),
            name: p.name,
            category: p.category_name,
            price: p.price,
            originalPrice: p.original_price,
            discount: p.discount_percent,
            stock: p.stock_quantity,
            unit: p.unit,
            image: p.image_url,
            description: p.description
          }));
          setProducts(formattedProducts);
        }
      } catch (error) {
        console.error('Failed to fetch products:', error);
        // Fall back to initial products if API fails
        setProducts(INITIAL_PRODUCTS);
      }
    };

    fetchProducts();
  }, []);

  // Fetch Categories
  useEffect(() => {
    fetch('http://localhost:5001/api/products/categories')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setCategoriesList(data.categories);
          const catMap: Record<string, number> = {};
          data.categories.forEach((c: any) => {
            catMap[c.name] = c.id;
          });
          setCategories(catMap);
        }
      })
      .catch(err => console.error('Failed to load categories:', err));
  }, []);

  // Handle Login
  const handleLogin = (user: User, token?: string) => {
    setCurrentUser(user);
    setActiveTab(user.role === Role.ADMIN ? 'admin-analytics' : 'home');

    // Save to localStorage for persistence
    localStorage.setItem('currentUser', JSON.stringify(user));
    if (token) {
      localStorage.setItem('authToken', token);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setCart([]);
    setActiveTab('home');

    // Clear localStorage
    localStorage.removeItem('currentUser');
    localStorage.removeItem('authToken');
  };

  // Cart Logic
  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === productId);
      if (existing && existing.quantity > 1) {
        return prev.map(item => item.id === productId ? { ...item, quantity: item.quantity - 1 } : item);
      }
      return prev.filter(item => item.id !== productId);
    });
  };

  const clearCart = () => setCart([]);

  // Fetch User Data (Orders & Addresses)
  useEffect(() => {
    if (currentUser && currentUser.role === Role.USER) {
      const token = localStorage.getItem('authToken');

      // Fetch Orders
      fetch('http://localhost:5001/api/orders/my-orders', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            const formattedOrders = data.orders.map((o: any) => ({
              id: o.order_number,
              userId: currentUser.id,
              items: o.items ? o.items.map((i: any) => ({
                id: i.id.toString(),
                name: i.name,
                image: i.image,
                quantity: i.quantity,
                price: 0,
                unit: ''
              })) : [],
              total: o.total_amount,
              status: o.status,
              date: o.created_at,
              address: o.shipping_address
            }));
            // We might need to fetch items for each order or adjust the type. 
            // For now, let's keep it simple or fetch full details if needed.
            // Actually, the backend response for my-orders might include items_count but not full items.
            // Let's adjust the Order type or fetch details on demand. 
            // For this clone, let's assume we fetch full details or mock items for the list view to avoid N+1 requests immediately.
            // Or better: The backend `getUserOrders` returns `items_count`. 
            // We can just store basic info and fetch details in OrderTracking if clicked.
            // But OrderTracking expects `items`. Let's assume we need to modify OrderTracking or fetch items.
            // Simplest fix: The current backend `getUserOrders` does LEFT JOIN order_items but groups by order.id.
            // Let's rely on `orders` state containing basic info.
            setOrders(formattedOrders);
          }
        })
        .catch(err => console.error('Failed to fetch orders:', err));

      // Fetch Addresses
      fetch('http://localhost:5001/api/users/addresses', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            const addresses = data.addresses.map((a: any) =>
              `${a.address_line1}, ${a.address_line2 ? a.address_line2 + ', ' : ''}${a.city}, ${a.zip_code}`
            );
            // Update current user with fetched addresses
            setCurrentUser(prev => prev ? ({ ...prev, addresses }) : null);
          }
        })
        .catch(err => console.error('Failed to fetch addresses:', err));
    }
  }, [currentUser?.id]);

  // Handle Login


  // Order Logic
  const placeOrder = async (address: string) => {
    if (!currentUser) return;

    try {
      const token = localStorage.getItem('authToken');
      const orderData = {
        items: cart.map(item => ({
          product_id: item.id,
          quantity: item.quantity
        })),
        shipping_address: address,
        payment_method: 'UPI', // Default for now
        notes: ''
      };

      const response = await fetch('http://localhost:5001/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(orderData)
      });

      if (response.ok) {
        const result = await response.json();
        // Add new order to local state and clear cart
        const newOrder: Order = {
          id: result.order.order_number,
          userId: currentUser.id,
          items: [...cart], // Keep local items for immediate display
          total: result.order.total_amount,
          status: OrderStatus.PLACED,
          date: new Date().toISOString(),
          address
        };

        setOrders(prev => [newOrder, ...prev]);
        setCart([]);
        setActiveTab('orders');

        // Also save address if it's new (simple logic: just try to add it)
        // Check if address exists in list
        // Auto-save address if it's new
        if (!currentUser.addresses?.some(a => a.toLowerCase() === address.toLowerCase())) {
          addAddress(address);
        }
      } else {
        const error = await response.json();
        alert(`Failed to place order: ${error.message}`);
      }
    } catch (err) {
      console.error('Order placement failed:', err);
      alert('Failed to place order. Check network.');
    }
  };

  const addAddress = async (newAddress: string) => {
    try {
      const token = localStorage.getItem('authToken');
      const response = await fetch('http://localhost:5001/api/users/addresses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          address_line1: newAddress,
          city: 'Bangalore', // Defaulting for demo
          zip_code: '560001',
          is_default: true
        })
      });

      if (response.ok) {
        setCurrentUser(prev => prev ? ({
          ...prev,
          addresses: [newAddress, ...(prev.addresses || [])]
        }) : null);
      }
    } catch (err) {
      console.error('Failed to save address:', err);
    }
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status } : o));
  };

  // Admin Inventory Management with Backend Integration
  const updateProduct = async (updatedProduct: Product) => {
    try {
      const token = localStorage.getItem('authToken');
      const response = await fetch(`http://localhost:5001/api/products/${updatedProduct.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: updatedProduct.name,
          category_id: getCategory_id(updatedProduct.category),
          description: updatedProduct.description,
          price: updatedProduct.price,
          original_price: updatedProduct.originalPrice,
          discount_percent: updatedProduct.discount,
          stock_quantity: updatedProduct.stock,
          unit: updatedProduct.unit,
          image_url: updatedProduct.image
        })
      });

      if (response.ok) {
        setProducts(prev => prev.map(p => p.id === updatedProduct.id ? updatedProduct : p));
      } else {
        const error = await response.json();
        console.error('Failed to update product:', error);
        // Still update local state as fallback
        setProducts(prev => prev.map(p => p.id === updatedProduct.id ? updatedProduct : p));
      }
    } catch (error) {
      console.error('Network error updating product:', error);
      // Still update local state as fallback
      setProducts(prev => prev.map(p => p.id === updatedProduct.id ? updatedProduct : p));
    }
  };

  const addProduct = async (newProduct: Product) => {
    try {
      console.log('Attempting to add product:', newProduct);
      console.log('Available categories map:', categories);
      const catId = getCategory_id(newProduct.category);
      console.log('Mapped category ID:', catId);

      const token = localStorage.getItem('authToken');
      const payload = {
        name: newProduct.name,
        category_id: catId,
        description: newProduct.description,
        price: newProduct.price,
        original_price: newProduct.originalPrice,
        discount_percent: newProduct.discount,
        stock_quantity: newProduct.stock,
        unit: newProduct.unit,
        image_url: newProduct.image
      };
      console.log('Sending payload to backend:', payload);

      const response = await fetch('http://localhost:5001/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        const result = await response.json();
        // Convert backend response to frontend format
        const addedProduct = {
          id: result.product.id.toString(),
          name: result.product.name,
          category: newProduct.category,
          price: result.product.price,
          originalPrice: result.product.original_price,
          discount: result.product.discount_percent,
          stock: result.product.stock_quantity,
          unit: result.product.unit,
          image: result.product.image_url,
          description: result.product.description
        };
        setProducts(prev => [...prev, addedProduct]);
      } else {
        const error = await response.json();
        console.error('Failed to add product:', error);
        alert(`Failed to add product: ${error.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Network error adding product:', error);
      alert('Failed to add product. Please check your network connection.');
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      const token = localStorage.getItem('authToken');
      const response = await fetch(`http://localhost:5001/api/products/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        setProducts(prev => prev.filter(p => p.id !== id));
      } else {
        const error = await response.json();
        console.error('Failed to delete product:', error);
        alert(`Failed to delete product: ${error.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Network error deleting product:', error);
      alert('Failed to delete product. Please check your network connection.');
    }
  };

  // Helper function to get category ID
  const getCategory_id = (categoryName: string): number => {
    return categories[categoryName] || 1; // Default to 1 if not found
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading application...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        currentUser={currentUser}
        onLogout={handleLogout}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        cartCount={cart.reduce((acc, item) => acc + item.quantity, 0)}
      />

      <main className="flex-grow container mx-auto px-4 py-6 mb-20 md:mb-0">
        {currentUser.role === Role.USER ? (
          <UserDashboard
            activeTab={activeTab}
            products={products}
            cart={cart}
            orders={orders.filter(o => o.userId === currentUser.id)}
            searchQuery={searchQuery}
            addToCart={addToCart}
            removeFromCart={removeFromCart}
            placeOrder={placeOrder}
            addAddress={addAddress}
            currentUser={currentUser}
          />
        ) : (
          <AdminDashboard
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            products={products}
            orders={orders}
            updateOrderStatus={updateOrderStatus}
            updateProduct={updateProduct}
            addProduct={addProduct}
            deleteProduct={deleteProduct}
            categories={categoriesList}
            adminUsers={adminUsers}
            currentUser={currentUser}
          />
        )}
      </main>
    </div>
  );
};

export default App;
