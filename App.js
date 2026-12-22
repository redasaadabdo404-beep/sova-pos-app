
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Image, Platform, Pressable,
  SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View
} from 'react-native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';

// الملفات موجودة في المجلد الرئيسي للمشروع
import { supabase } from './supabase';
import { money } from './format';
import { printReceipt } from './receipt';

const C = {
  bg:'#f4f0e8', paper:'#fffdf8', ink:'#29241e',
  muted:'#81786d', olive:'#68704c', gold:'#b7955d',
  line:'#e8dfd1', dark:'#211c17', red:'#b64e3e'
};

const rolesCanManage = ['admin', 'manager'];

const showMessage = msg =>
  Platform.OS === 'web'
    ? window.alert(msg)
    : Alert.alert('SOVA POS', msg);

function Field({
  label, value, onChangeText, placeholder,
  secureTextEntry, keyboardType
}) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder || ''}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        style={s.input}
        autoCapitalize="none"
      />
    </View>
  );
}

function Btn({ title, onPress, secondary, danger, disabled }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        s.btn,
        secondary && s.btnLight,
        danger && s.btnDanger,
        disabled && { opacity: .45 }
      ]}
    >
      <Text style={[s.btnText, secondary && { color: C.ink }]}>
        {title}
      </Text>
    </Pressable>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [role, setRole] = useState('cashier');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState('الكل');
  const [cart, setCart] = useState([]);
  const [discount, setDiscount] = useState('0');
  const [view, setView] = useState('cash');
  const [orders, setOrders] = useState([]);

  const [customer, setCustomer] = useState('عميل نقدي');
  const [phone, setPhone] = useState('');
  const [orderType, setOrderType] = useState('داخل الكافيه');
  const [tableNumber, setTableNumber] = useState('');
  const [address, setAddress] = useState('');
  const [payment, setPayment] = useState('نقدي');
  const [notes, setNotes] = useState('');

  const [productName, setProductName] = useState('');
  const [productCategory, setProductCategory] = useState('مشروبات ساخنة');
  const [productPrice, setProductPrice] = useState('');
  const [productImage, setProductImage] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const isManager = rolesCanManage.includes(role);

  const categories = useMemo(
    () => [
      'الكل',
      ...new Set(
        products
          .filter(p => p.active !== false)
          .map(p => p.category)
          .filter(Boolean)
      )
    ],
    [products]
  );

  const subtotal = cart.reduce(
    (sum, p) => sum + Number(p.price || 0) * p.quantity,
    0
  );

  const discountValue = Math.min(
    Math.max(Number(discount) || 0, 0),
    subtotal
  );

  const total = Math.max(0, subtotal - discountValue);

  // المنتجات المخفية لا تظهر في الكاشير
  const visibleProducts = products.filter(
    p => p.active !== false &&
    (category === 'الكل' || p.category === category)
  );

  useEffect(() => {
    let mounted = true;

    async function restore() {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted || error) return;

      if (data.session) {
        acceptSession(data.session);
      }
    }

    restore();

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!mounted) return;

      setSession(next);

      if (next?.user) {
        const u = next.user;
        setRole(
          u.app_metadata?.role ||
          u.user_metadata?.role ||
          'cashier'
        );
      } else {
        setRole('cashier');
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (session?.user) {
      loadProducts();
      loadOrders();
    }
  }, [session]);

  async function acceptSession(next) {
    setSession(next);

    const u = next?.user;

    setRole(
      u?.app_metadata?.role ||
      u?.user_metadata?.role ||
      'cashier'
    );
  }

  async function login() {
    if (!email.trim() || !password) {
      return showMessage('اكتب البريد الإلكتروني وكلمة المرور');
    }

    setBusy(true);

    const { data, error } =
      await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      });

    setBusy(false);

    if (error) return showMessage(error.message);

    await acceptSession(data.session);
  }

  async function logout() {
    await supabase.auth.signOut();
    setCart([]);
    setSession(null);
    setPassword('');
  }

  async function loadProducts() {
    setLoadingProducts(true);

    const { data, error } = await supabase
      .from('products')
      .select('id,name,category,price,image,active')
      .order('name');

    setLoadingProducts(false);

    if (error) {
      return showMessage(
        `تعذر تحميل المنتجات: ${error.message}`
      );
    }

    // نحتفظ بالمنتجات المخفية حتى يستطيع المدير إظهارها
    setProducts(data || []);
  }

  async function loadOrders() {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      return showMessage(
        `تعذر تحميل الطلبات: ${error.message}`
      );
    }

    setOrders(data || []);
  }

  function addProduct(p) {
    if (p.active === false) return;

    setCart(prev => {
      const found = prev.find(
        x => String(x.id) === String(p.id)
      );

      return found
        ? prev.map(x =>
            String(x.id) === String(p.id)
              ? { ...x, quantity: x.quantity + 1 }
              : x
          )
        : [...prev, { ...p, quantity: 1 }];
    });
  }

  function changeQty(id, delta) {
    setCart(prev =>
      prev
        .map(p =>
          String(p.id) === String(id)
            ? { ...p, quantity: p.quantity + delta }
            : p
        )
        .filter(p => p.quantity > 0)
    );
  }

  async function checkout() {
    if (!cart.length) return;

    if (
      orderType === 'داخل الكافيه' &&
      !tableNumber.trim()
    ) {
      return showMessage('اكتب رقم الترابيزة');
    }

    if (
      orderType === 'دليفري' &&
      !address.trim()
    ) {
      return showMessage('اكتب عنوان التوصيل');
    }

    setBusy(true);

    const order = {
      order_number: `SOVA-POS-${Date.now()}`,
      customer: customer.trim() || 'عميل نقدي',
      phone: phone.trim(),
      address: address.trim(),
      order_type: orderType,
      method: payment,
      table_number: tableNumber.trim(),
      notes: notes.trim(),
      items: cart.map(p => ({
        id: p.id,
        name: p.name,
        price: Number(p.price),
        quantity: p.quantity,
        qty: p.quantity
      })),
      subtotal,
      discount: discountValue,
      total,
      status: 'جديد'
    };

    const { data, error } = await supabase
      .from('orders')
      .insert(order)
      .select()
      .single();

    setBusy(false);

    if (error) {
      return showMessage(
        `تعذر حفظ الطلب: ${error.message}`
      );
    }

    setCart([]);
    setDiscount('0');
    setCustomer('عميل نقدي');
    setPhone('');
    setTableNumber('');
    setAddress('');
    setNotes('');
    setView('cash');

    await loadOrders();

    try {
      await printReceipt(data || order);
    } catch (e) {
      showMessage(
        `تم حفظ البيع، لكن تعذرت الطباعة: ${e.message}`
      );
      return;
    }

    showMessage('تم حفظ البيع بنجاح');
  }

  async function saveProduct() {
    if (!isManager) {
      return showMessage('الصلاحية غير متاحة');
    }

    const payload = {
      name: productName.trim(),
      category: productCategory.trim(),
      price: Number(productPrice),
      image: productImage.trim() || null,
      active: true
    };

    if (
      !payload.name ||
      !payload.category ||
      !payload.price ||
      payload.price <= 0
    ) {
      return showMessage('أكمل بيانات المنتج بشكل صحيح');
    }

    setBusy(true);

    const q = editingId
      ? supabase
          .from('products')
          .update(payload)
          .eq('id', editingId)
      : supabase
          .from('products')
          .insert(payload);

    const { error } = await q;

    setBusy(false);

    if (error) {
      return showMessage(
        `تعذر حفظ المنتج: ${error.message}`
      );
    }

    resetProduct();
    await loadProducts();
    showMessage('تم حفظ المنتج');
  }

  function resetProduct() {
    setEditingId(null);
    setProductName('');
    setProductCategory('مشروبات ساخنة');
    setProductPrice('');
    setProductImage('');
  }

  function editProduct(p) {
    setEditingId(p.id);
    setProductName(p.name);
    setProductCategory(p.category);
    setProductPrice(String(p.price));
    setProductImage(p.image || '');
    setView('menu');
  }

  async function toggleProduct(p) {
    if (!isManager) return;

    const newActive = p.active === false;

    const { error } = await supabase
      .from('products')
      .update({ active: newActive })
      .eq('id', p.id);

    if (error) return showMessage(error.message);

    await loadProducts();

    showMessage(
      newActive ? 'تم إظهار المنتج' : 'تم إخفاء المنتج'
    );
  }

  async function changeStatus(order, status) {
    const { error } = await supabase
      .from('orders')
      .update({ status })
      .eq('id', order.id);

    if (error) return showMessage(error.message);

    await loadOrders();
  }

  async function deleteOrderHistory() {
    if (!isManager) return;

    const yes = Platform.OS === 'web'
      ? window.confirm('حذف كل الطلبات نهائياً؟')
      : await new Promise(resolve => {
          Alert.alert(
            'تأكيد الحذف',
            'هل تريد حذف كل الطلبات نهائياً؟',
            [
              { text: 'إلغاء', onPress: () => resolve(false) },
              { text: 'حذف', style: 'destructive', onPress: () => resolve(true) }
            ]
          );
        });

    if (!yes) return;

    const { error } = await supabase
      .from('orders')
      .delete()
      .not('id', 'is', null);

    if (error) return showMessage(error.message);

    await loadOrders();
    showMessage('تم حذف سجل الطلبات');
  }

  if (!session) {
    return (
      <SafeAreaView style={s.login}>
        <ExpoStatusBar style="dark" />

        <View style={s.loginCard}>
          <View style={s.logo}>
            <Text style={s.logoText}>S</Text>
          </View>

          <Text style={s.brand}>SOVA CAFE</Text>
          <Text style={s.kicker}>
            POINT OF SALE · MANAGEMENT
          </Text>

          <Text style={s.heading}>
            تسجيل دخول الفريق
          </Text>

          <Text style={s.muted}>
            سجّل الدخول بحسابك المعتمد على Supabase.
          </Text>

          <Field
            label="البريد الإلكتروني"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
          />

          <Field
            label="كلمة المرور"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <Btn
            title={busy ? 'جاري الدخول...' : 'دخول النظام'}
            onPress={login}
            disabled={busy}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.root}>
      <ExpoStatusBar style="light" />

      <View style={s.topbar}>
        <View style={s.brandRow}>
          <View style={s.logoSmall}>
            <Text style={s.logoText}>S</Text>
          </View>

          <View>
            <Text style={s.brandWhite}>SOVA CAFE</Text>
            <Text style={s.kickerLight}>
              POINT OF SALE · MANAGEMENT
            </Text>
          </View>
        </View>

        <Btn
          title="خروج"
          secondary
          onPress={logout}
        />
      </View>

      <View style={s.welcome}>
        <View>
          <Text style={s.kicker}>لوحة تشغيل SOVA</Text>
          <Text style={s.heading}>أهلاً بيك 👋</Text>
          <Text style={s.muted}>
            الكاشير والمنيو والطلبات في مكان واحد.
          </Text>
        </View>

        <Text style={s.role}>{role}</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.nav}
      >
        {[
          ['cash', 'الكاشير'],
          ['orders', 'الطلبات'],
          ['kitchen', 'المطبخ'],
          ...(isManager
            ? [
                ['menu', 'إدارة المنيو'],
                ['reports', 'التقارير']
              ]
            : [])
        ].map(([id, label]) => (
          <Pressable
            key={id}
            onPress={() => setView(id)}
            style={[
              s.tab,
              view === id && s.tabActive
            ]}
          >
            <Text
              style={[
                s.tabText,
                view === id && s.tabTextActive
              ]}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={s.content}>
        {view === 'cash' && (
          <View style={s.cashLayout}>
            <View style={s.panel}>
              <View style={s.rowBetween}>
                <Text style={s.sectionTitle}>المنيو</Text>
                <Btn
                  title="تحديث"
                  secondary
                  onPress={loadProducts}
                />
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginVertical: 12 }}
              >
                {categories.map(c => (
                  <Pressable
                    key={c}
                    onPress={() => setCategory(c)}
                    style={[
                      s.category,
                      category === c && s.categoryActive
                    ]}
                  >
                    <Text
                      style={[
                        s.categoryText,
                        category === c && { color: '#fff' }
                      ]}
                    >
                      {c}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {loadingProducts ? (
                <ActivityIndicator color={C.olive} />
              ) : (
                <View style={s.products}>
                  {visibleProducts.map(p => (
                    <Pressable
                      key={String(p.id)}
                      onPress={() => addProduct(p)}
                      style={s.product}
                    >
                      {p.image ? (
                        <Image
                          source={{ uri: p.image }}
                          style={s.productImage}
                        />
                      ) : (
                        <View style={s.productImagePlaceholder}>
                          <Text style={{ fontSize: 28 }}>☕</Text>
                        </View>
                      )}

                      <Text style={s.productName}>
                        {p.name}
                      </Text>

                      <Text style={s.productPrice}>
                        {money(p.price)}
                      </Text>

                      <Text style={s.addText}>
                        ＋ إضافة للفاتورة
                      </Text>
                    </Pressable>
                  ))}

                  {!visibleProducts.length && (
                    <Text style={s.empty}>
                      لا توجد منتجات في هذا القسم
                    </Text>
                  )}
                </View>
              )}
            </View>

            <View style={s.panel}>
              <View style={s.rowBetween}>
                <Text style={s.sectionTitle}>
                  الفاتورة الحالية
                </Text>

                <Btn
                  title="تفريغ"
                  secondary
                  onPress={() => setCart([])}
                />
              </View>

              {!cart.length ? (
                <Text style={s.empty}>
                  اختار منتجات من المنيو
                </Text>
              ) : (
                cart.map(p => (
                  <View
                    key={String(p.id)}
                    style={s.cartRow}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={s.productName}>
                        {p.name}
                      </Text>

                      <Text style={s.muted}>
                        {money(p.price)} × {p.quantity}
                      </Text>
                    </View>

                    <View style={s.qty}>
                      <Btn
                        title="−"
                        secondary
                        onPress={() => changeQty(p.id, -1)}
                      />

                      <Text>{p.quantity}</Text>

                      <Btn
                        title="+"
                        secondary
                        onPress={() => changeQty(p.id, 1)}
                      />
                    </View>
                  </View>
                ))
              )}

              <Field
                label="خصم الفاتورة (ج.م)"
                value={discount}
                onChangeText={setDiscount}
                keyboardType="decimal-pad"
              />

              <View style={s.sum}>
                <Text>قبل الخصم</Text>
                <Text>{money(subtotal)}</Text>
              </View>

              <View style={s.sum}>
                <Text>الخصم</Text>
                <Text>{money(discountValue)}</Text>
              </View>

              <View style={s.sumTotal}>
                <Text>المطلوب</Text>
                <Text style={s.totalText}>
                  {money(total)}
                </Text>
              </View>

              <Btn
                title="تأكيد البيع والطباعة"
                onPress={() => setView('checkout')}
                disabled={!cart.length}
              />
            </View>
          </View>
        )}

        {view === 'checkout' && (
          <View style={s.panel}>
            <Text style={s.sectionTitle}>
              بيانات الفاتورة
            </Text>

            <Field
              label="اسم العميل"
              value={customer}
              onChangeText={setCustomer}
            />

            <Field
              label="رقم الهاتف"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />

            <Text style={s.label}>نوع الطلب</Text>

            <View style={s.choiceRow}>
              {['داخل الكافيه', 'تيك أواي', 'دليفري'].map(x => (
                <Btn
                  key={x}
                  title={x}
                  secondary={orderType !== x}
                  onPress={() => setOrderType(x)}
                />
              ))}
            </View>

            {orderType === 'داخل الكافيه' && (
              <Field
                label="رقم الترابيزة"
                value={tableNumber}
                onChangeText={setTableNumber}
              />
            )}

            {orderType === 'دليفري' && (
              <Field
                label="عنوان التوصيل"
                value={address}
                onChangeText={setAddress}
              />
            )}

            <Text style={s.label}>طريقة الدفع</Text>

            <View style={s.choiceRow}>
              {['نقدي', 'فيزا', 'محفظة'].map(x => (
                <Btn
                  key={x}
                  title={x}
                  secondary={payment !== x}
                  onPress={() => setPayment(x)}
                />
              ))}
            </View>

            <Field
              label="ملاحظات"
              value={notes}
              onChangeText={setNotes}
            />

            <View style={s.sumTotal}>
              <Text>الإجمالي</Text>
              <Text style={s.totalText}>
                {money(total)}
              </Text>
            </View>

            <Btn
              title={busy ? 'جاري الحفظ...' : 'حفظ وطباعة الفاتورة'}
              onPress={checkout}
              disabled={busy}
            />

            <Btn
              title="رجوع للفاتورة"
              secondary
              onPress={() => setView('cash')}
            />
          </View>
        )}

        {view === 'orders' && (
          <View style={s.panel}>
            <View style={s.rowBetween}>
              <Text style={s.sectionTitle}>كل الطلبات</Text>
              <Btn
                title="تحديث"
                secondary
                onPress={loadOrders}
              />
            </View>

            {orders.map(o => (
              <View
                key={String(o.id)}
                style={s.orderCard}
              >
                <Text style={s.productName}>
                  {o.order_number || `طلب #${o.id}`}
                </Text>

                <Text style={s.muted}>
                  {o.customer || 'عميل'} · {o.order_type || ''}
                </Text>

                <Text style={s.productPrice}>
                  {money(o.total)}
                </Text>

                <Text>{o.status || 'جديد'}</Text>

                <Btn
                  title="طباعة"
                  secondary
                  onPress={() =>
                    printReceipt(o).catch(e =>
                      showMessage(e.message)
                    )
                  }
                />
              </View>
            ))}

            {!orders.length && (
              <Text style={s.empty}>لا توجد طلبات</Text>
            )}
          </View>
        )}

        {view === 'kitchen' && (
          <View style={s.panel}>
            <View style={s.rowBetween}>
              <Text style={s.sectionTitle}>
                شاشة المطبخ والتحضير
              </Text>

              <Btn
                title="تحديث"
                secondary
                onPress={loadOrders}
              />
            </View>

            {orders
              .filter(o =>
                !['تم التسليم', 'ملغي'].includes(o.status)
              )
              .map(o => (
                <View
                  key={String(o.id)}
                  style={s.orderCard}
                >
                  <Text style={s.productName}>
                    {o.order_number || `طلب #${o.id}`}
                  </Text>

                  <Text>
                    {o.order_type} · {o.table_number || o.address || ''}
                  </Text>

                  {(o.items || []).map((it, i) => (
                    <Text key={i} style={s.muted}>
                      {it.name} × {it.quantity || it.qty || 1}
                    </Text>
                  ))}

                  <Text style={{ marginVertical: 8 }}>
                    الحالة: {o.status}
                  </Text>

                  <View style={s.choiceRow}>
                    {[
                      'قيد التجهيز',
                      'جاهز للاستلام',
                      'خرج للتوصيل',
                      'تم التسليم'
                    ].map(st => (
                      <Btn
                        key={st}
                        title={st}
                        secondary
                        onPress={() => changeStatus(o, st)}
                      />
                    ))}
                  </View>
                </View>
              ))}

            {!orders.some(o =>
              !['تم التسليم', 'ملغي'].includes(o.status)
            ) && (
              <Text style={s.empty}>
                لا توجد طلبات قيد التحضير
              </Text>
            )}
          </View>
        )}

        {view === 'menu' && isManager && (
          <View style={s.panel}>
            <Text style={s.sectionTitle}>
              {editingId ? 'تعديل منتج' : 'إضافة منتج'}
            </Text>

            <Field
              label="اسم المنتج"
              value={productName}
              onChangeText={setProductName}
            />

            <Field
              label="القسم"
              value={productCategory}
              onChangeText={setProductCategory}
            />

            <Field
              label="السعر بالجنيه"
              value={productPrice}
              onChangeText={setProductPrice}
              keyboardType="decimal-pad"
            />

            <Field
              label="رابط الصورة"
              value={productImage}
              onChangeText={setProductImage}
            />

            <Btn
              title={busy ? 'جاري الحفظ...' : 'حفظ المنتج'}
              onPress={saveProduct}
              disabled={busy}
            />

            <Btn
              title="منتج جديد / إلغاء"
              secondary
              onPress={resetProduct}
            />

            <Text style={[s.sectionTitle, { marginTop: 22 }]}>
              إدارة المنتجات
            </Text>

            {products.map(p => (
              <View
                key={String(p.id)}
                style={s.cartRow}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.productName}>
                    {p.name}
                  </Text>

                  <Text style={s.muted}>
                    {p.category} · {money(p.price)}
                    {p.active === false ? ' · مخفي' : ''}
                  </Text>
                </View>

                <Btn
                  title="تعديل"
                  secondary
                  onPress={() => editProduct(p)}
                />

                <Btn
                  title={p.active === false ? 'إظهار' : 'إخفاء'}
                  secondary
                  onPress={() => toggleProduct(p)}
                />
              </View>
            ))}
          </View>
        )}

        {view === 'reports' && isManager && (
          <View style={s.panel}>
            <View style={s.rowBetween}>
              <Text style={s.sectionTitle}>
                تقارير المبيعات
              </Text>

              <Btn
                title="تحديث"
                secondary
                onPress={loadOrders}
              />
            </View>

            <View style={s.stats}>
              <View style={s.stat}>
                <Text>إجمالي المبيعات</Text>
                <Text style={s.totalText}>
                  {money(
                    orders.reduce(
                      (a, o) => a + Number(o.total || 0),
                      0
                    )
                  )}
                </Text>
              </View>

              <View style={s.stat}>
                <Text>عدد الطلبات</Text>
                <Text style={s.totalText}>
                  {orders.length}
                </Text>
              </View>

              <View style={s.stat}>
                <Text>متوسط الفاتورة</Text>
                <Text style={s.totalText}>
                  {money(
                    orders.length
                      ? orders.reduce(
                          (a, o) => a + Number(o.total || 0),
                          0
                        ) / orders.length
                      : 0
                  )}
                </Text>
              </View>
            </View>

            <Btn
              title="حذف كل الطلبات"
              danger
              onPress={deleteOrderHistory}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  login: {
    flex: 1, backgroundColor: C.bg,
    justifyContent: 'center', padding: 20
  },
  loginCard: {
    backgroundColor: C.paper, borderRadius: 22,
    padding: 24, borderWidth: 1, borderColor: C.line,
    maxWidth: 480, width: '100%', alignSelf: 'center'
  },
  logo: {
    width: 68, height: 68, borderRadius: 16,
    backgroundColor: C.gold, alignItems: 'center',
    justifyContent: 'center', alignSelf: 'center',
    marginBottom: 10
  },
  logoText: {
    fontSize: 42, fontWeight: 'bold', color: C.dark
  },
  brand: {
    textAlign: 'center', fontWeight: 'bold',
    fontSize: 20, letterSpacing: 3, color: C.dark
  },
  kicker: {
    textAlign: 'center', color: C.gold,
    fontSize: 10, letterSpacing: 2, marginVertical: 6
  },
  heading: {
    fontSize: 23, fontWeight: 'bold',
    color: C.ink, textAlign: 'center', marginVertical: 10
  },
  muted: { color: C.muted, fontSize: 12, lineHeight: 20 },
  field: { marginVertical: 7 },
  label: {
    fontWeight: 'bold', fontSize: 13,
    color: C.ink, marginBottom: 6
  },
  input: {
    backgroundColor: '#fff', borderWidth: 1,
    borderColor: C.line, borderRadius: 10,
    padding: 12, textAlign: 'right', color: C.ink
  },
  btn: {
    backgroundColor: C.olive, borderRadius: 10,
    paddingVertical: 11, paddingHorizontal: 14,
    alignItems: 'center', justifyContent: 'center',
    marginVertical: 4
  },
  btnLight: { backgroundColor: '#eee9de' },
  btnDanger: { backgroundColor: C.red },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  topbar: {
    backgroundColor: C.dark, padding: 12,
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between'
  },
  brandRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10
  },
  logoSmall: {
    width: 42, height: 42, borderRadius: 12,
    backgroundColor: C.gold, alignItems: 'center',
    justifyContent: 'center'
  },
  brandWhite: { color: '#fff', fontWeight: 'bold', letterSpacing: 2 },
  kickerLight: { color: '#c6b99f', fontSize: 8, letterSpacing: 1 },
  welcome: {
    padding: 16, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center'
  },
  role: { color: C.olive, fontWeight: 'bold' },
  nav: { maxHeight: 54, paddingHorizontal: 10 },
  tab: {
    backgroundColor: '#e9e3d8', paddingHorizontal: 16,
    paddingVertical: 10, borderRadius: 24, marginHorizontal: 4
  },
  tabActive: { backgroundColor: C.olive },
  tabText: { color: '#625a4f', fontSize: 12, fontWeight: 'bold' },
  tabTextActive: { color: '#fff' },
  content: { padding: 12, paddingBottom: 40 },
  cashLayout: { gap: 14 },
  panel: {
    backgroundColor: C.paper, borderRadius: 17,
    borderWidth: 1, borderColor: C.line,
    padding: 15, marginBottom: 12
  },
  rowBetween: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', gap: 8
  },
  sectionTitle: {
    fontSize: 18, fontWeight: 'bold',
    color: C.ink, marginBottom: 8
  },
  category: {
    backgroundColor: '#eee9de', paddingHorizontal: 13,
    paddingVertical: 8, borderRadius: 20, marginRight: 7
  },
  categoryActive: { backgroundColor: C.olive },
  categoryText: { color: C.ink, fontSize: 12 },
  products: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 9
  },
  product: {
    width: '48%', backgroundColor: '#fff',
    borderWidth: 1, borderColor: C.line,
    borderRadius: 13, padding: 9
  },
  productImage: {
    width: '100%', height: 95,
    borderRadius: 9, backgroundColor: '#e8dfd1'
  },
  productImagePlaceholder: {
    height: 95, borderRadius: 9,
    backgroundColor: '#e8dfd1',
    alignItems: 'center', justifyContent: 'center'
  },
  productName: {
    fontWeight: 'bold', color: C.ink, fontSize: 13
  },
  productPrice: {
    color: C.olive, fontWeight: 'bold', marginTop: 5
  },
  addText: {
    fontSize: 11, color: C.gold,
    marginTop: 7, fontWeight: 'bold'
  },
  empty: {
    textAlign: 'center', color: C.muted, padding: 25
  },
  cartRow: {
    flexDirection: 'row', alignItems: 'center',
    gap: 8, borderBottomWidth: 1,
    borderBottomColor: C.line, paddingVertical: 11
  },
  qty: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sum: {
    flexDirection: 'row',
    justifyContent: 'space-between', paddingVertical: 7
  },
  sumTotal: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', borderTopWidth: 1,
    borderTopColor: C.line, paddingTop: 12, marginTop: 8
  },
  totalText: {
    fontSize: 19, fontWeight: 'bold', color: C.olive
  },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  orderCard: {
    borderWidth: 1, borderColor: C.line,
    borderRadius: 12, padding: 12, marginTop: 10, gap: 5
  },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: {
    backgroundColor: '#e9e3d6', padding: 12,
    borderRadius: 12, flexGrow: 1, minWidth: 130
  }
});
