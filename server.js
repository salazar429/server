const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Configuración
const JWT_SECRET = process.env.JWT_SECRET || 'sistema_facturacion_secret_key_2024';
const SALT_ROUNDS = 10;

// ============ BASE DE DATOS EN MEMORIA ============
const Database = {
    // Usuarios del dueño (solo uno)
    owner: {
        id: 'owner_1',
        username: 'admin',
        password: bcrypt.hashSync('admin123', SALT_ROUNDS),
        email: 'admin@sistema.com'
    },
    
    // Vendedoras
    vendedoras: [
        {
            id: 'v_1',
            nombre: 'María González',
            usuario: 'maria_g',
            password: bcrypt.hashSync('123456', SALT_ROUNDS),
            status: 'activa',
            tienda: 'Tienda Centro',
            ventasHoy: 1250,
            fechaCreacion: new Date().toISOString()
        },
        {
            id: 'v_2',
            nombre: 'Ana Rodríguez',
            usuario: 'ana_r',
            password: bcrypt.hashSync('123456', SALT_ROUNDS),
            status: 'activa',
            tienda: 'Tienda Norte',
            ventasHoy: 890,
            fechaCreacion: new Date().toISOString()
        },
        {
            id: 'v_3',
            nombre: 'Laura Martínez',
            usuario: 'laura_m',
            password: bcrypt.hashSync('123456', SALT_ROUNDS),
            status: 'activa',
            tienda: 'Tienda Este',
            ventasHoy: 1560,
            fechaCreacion: new Date().toISOString()
        }
    ],
    
    // Productos
    productos: [
        {
            id: 'p_1',
            nombre: 'Camiseta Básica',
            categoria: 'ropa',
            precio: 15.00,
            stock: 25,
            minStock: 5,
            status: 'activo',
            fechaCreacion: new Date().toISOString()
        },
        {
            id: 'p_2',
            nombre: 'Pantalón Jeans',
            categoria: 'ropa',
            precio: 35.00,
            stock: 18,
            minStock: 3,
            status: 'activo',
            fechaCreacion: new Date().toISOString()
        },
        {
            id: 'p_3',
            nombre: 'Zapatos Deportivos',
            categoria: 'calzado',
            precio: 50.00,
            stock: 12,
            minStock: 2,
            status: 'activo',
            fechaCreacion: new Date().toISOString()
        },
        {
            id: 'p_4',
            nombre: 'Bolso de Cuero',
            categoria: 'accesorios',
            precio: 45.00,
            stock: 8,
            minStock: 2,
            status: 'bajo stock',
            fechaCreacion: new Date().toISOString()
        },
        {
            id: 'p_5',
            nombre: 'Reloj Casual',
            categoria: 'accesorios',
            precio: 60.00,
            stock: 5,
            minStock: 2,
            status: 'bajo stock',
            fechaCreacion: new Date().toISOString()
        },
        {
            id: 'p_6',
            nombre: 'Gafas de Sol',
            categoria: 'accesorios',
            precio: 25.00,
            stock: 15,
            minStock: 5,
            status: 'activo',
            fechaCreacion: new Date().toISOString()
        }
    ],
    
    // Ventas
    ventas: [
        {
            id: 's_1',
            fecha: new Date().toISOString(),
            vendedoraId: 'v_1',
            vendedoraNombre: 'María González',
            items: 3,
            total: 120.50,
            productos: [
                { id: 'p_1', nombre: 'Camiseta Básica', cantidad: 2, subtotal: 30.00 },
                { id: 'p_2', nombre: 'Pantalón Jeans', cantidad: 1, subtotal: 35.00 },
                { id: 'p_4', nombre: 'Bolso de Cuero', cantidad: 1, subtotal: 45.00 }
            ],
            sincronizada: true
        },
        {
            id: 's_2',
            fecha: new Date().toISOString(),
            vendedoraId: 'v_2',
            vendedoraNombre: 'Ana Rodríguez',
            items: 2,
            total: 75.00,
            productos: [
                { id: 'p_1', nombre: 'Camiseta Básica', cantidad: 1, subtotal: 15.00 },
                { id: 'p_3', nombre: 'Zapatos Deportivos', cantidad: 1, subtotal: 50.00 }
            ],
            sincronizada: true
        }
    ],
    
    // Códigos de sincronización activos
    syncCodes: []
};

// ============ MIDDLEWARE DE AUTENTICACIÓN ============

// Verificar token JWT
const verifyToken = (req, res, next) => {
    const token = req.headers['authorization']?.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'No autorizado' });
    }
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Token inválido' });
    }
};

// ============ RUTAS PÚBLICAS ============

// Ruta raíz - información del servidor (estilo server-simple)
app.get('/', (req, res) => {
    res.json({
        mensaje: '✅ SERVIDOR FUNCIONANDO',
        timestamp: new Date().toISOString(),
        vendedoras: Database.vendedoras.length,
        productos: Database.productos.length,
        endpoints: {
            auth: {
                login: '/api/auth/login',
                ownerLogin: '/api/owner/login'
            },
            vendedoras: {
                productos: 'GET /api/productos',
                validate: '/api/vendedoras/validate',
                sync: '/api/vendedoras/sync',
                ventas: 'POST /api/vendedoras/ventas',
                validateSync: '/api/vendedoras/validate-sync'
            },
            dueno: {
                vendedoras: 'GET/POST/PUT/DELETE /api/owner/vendedoras',
                productos: 'GET/POST/PUT/DELETE /api/owner/productos',
                ventas: 'GET /api/owner/ventas',
                syncCode: 'POST /api/owner/sync-code'
            }
        }
    });
});

// ============ RUTAS DE AUTENTICACIÓN ============

// Login para vendedoras (POST /api/login) - ESTILO SIMPLE
app.post('/api/login', async (req, res) => {
    console.log('📱 Login intento:', req.body);
    
    const { usuario, password } = req.body;
    
    if (!usuario || !password) {
        return res.status(400).json({ 
            success: false, 
            error: 'Usuario y contraseña requeridos' 
        });
    }
    
    // Buscar vendedora
    const vendedora = Database.vendedoras.find(v => 
        v.usuario === usuario && 
        v.status === 'activa'
    );
    
    if (!vendedora) {
        console.log('❌ Login fallido - usuario no encontrado:', usuario);
        return res.status(401).json({
            success: false,
            error: 'Credenciales incorrectas'
        });
    }
    
    // Verificar contraseña
    const validPassword = await bcrypt.compare(password, vendedora.password);
    
    if (!validPassword) {
        console.log('❌ Login fallido - contraseña incorrecta:', usuario);
        return res.status(401).json({
            success: false,
            error: 'Credenciales incorrectas'
        });
    }
    
    console.log('✅ Login exitoso:', vendedora.nombre);
    res.json({
        success: true,
        usuario: {
            id: vendedora.id,
            nombre: vendedora.nombre,
            usuario: vendedora.usuario,
            tienda: vendedora.tienda
        }
    });
});

// Login para vendedoras con JWT (endpoint adicional)
app.post('/api/auth/login', async (req, res) => {
    try {
        const { usuario, password } = req.body;
        
        if (!usuario || !password) {
            return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
        }
        
        const vendedora = Database.vendedoras.find(v => 
            v.usuario.toLowerCase() === usuario.toLowerCase() && 
            v.status === 'activa'
        );
        
        if (!vendedora) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }
        
        const validPassword = await bcrypt.compare(password, vendedora.password);
        
        if (!validPassword) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }
        
        const token = jwt.sign(
            { 
                id: vendedora.id, 
                usuario: vendedora.usuario,
                tipo: 'vendedora'
            }, 
            JWT_SECRET, 
            { expiresIn: '24h' }
        );
        
        res.json({
            success: true,
            token,
            usuario: {
                id: vendedora.id,
                nombre: vendedora.nombre,
                usuario: vendedora.usuario,
                tienda: vendedora.tienda
            }
        });
        
    } catch (error) {
        console.error('Error en login:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Login para dueño
app.post('/api/owner/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
        }
        
        if (username !== Database.owner.username) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }
        
        const validPassword = await bcrypt.compare(password, Database.owner.password);
        
        if (!validPassword) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }
        
        const token = jwt.sign(
            { 
                id: Database.owner.id, 
                username: Database.owner.username,
                tipo: 'owner'
            }, 
            JWT_SECRET, 
            { expiresIn: '24h' }
        );
        
        res.json({
            success: true,
            token,
            usuario: {
                username: Database.owner.username,
                email: Database.owner.email
            }
        });
        
    } catch (error) {
        console.error('Error en login dueño:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// ============ RUTAS PARA VENDEDORAS (ESTILO SIMPLE) ============

// OBTENER PRODUCTOS - para vendedoras (GET /api/productos)
app.get('/api/productos', (req, res) => {
    console.log('📦 Enviando productos a vendedora');
    res.json(Database.productos);
});

// ============ RUTAS PARA VENDEDORAS CON JWT ============

// Validar credenciales de vendedora (para sincronización offline)
app.post('/api/vendedoras/validate', (req, res) => {
    try {
        const { usuario, password } = req.body;
        
        const vendedora = Database.vendedoras.find(v => 
            v.usuario.toLowerCase() === usuario.toLowerCase() && 
            v.status === 'activa'
        );
        
        if (!vendedora) {
            return res.json({ valid: false });
        }
        
        res.json({
            valid: true,
            vendedora: {
                id: vendedora.id,
                nombre: vendedora.nombre,
                usuario: vendedora.usuario,
                tienda: vendedora.tienda
            }
        });
        
    } catch (error) {
        console.error('Error validando vendedora:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Sincronizar datos para vendedora
app.post('/api/vendedoras/sync', verifyToken, (req, res) => {
    try {
        if (req.user.tipo !== 'vendedora') {
            return res.status(403).json({ error: 'No autorizado' });
        }
        
        const vendedora = Database.vendedoras.find(v => v.id === req.user.id);
        
        if (!vendedora) {
            return res.status(404).json({ error: 'Vendedora no encontrada' });
        }
        
        const syncData = {
            vendedora: {
                id: vendedora.id,
                nombre: vendedora.nombre,
                usuario: vendedora.usuario,
                tienda: vendedora.tienda,
                status: vendedora.status
            },
            productos: Database.productos.map(p => ({
                id: p.id,
                nombre: p.nombre,
                categoria: p.categoria,
                precio: p.precio,
                stock: p.stock,
                minStock: p.minStock,
                status: p.status
            })),
            ventasPendientes: Database.ventas.filter(v => 
                v.vendedoraId === vendedora.id && !v.sincronizada
            ),
            timestamp: new Date().toISOString()
        };
        
        res.json(syncData);
        
    } catch (error) {
        console.error('Error en sincronización:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Registrar venta desde vendedora
app.post('/api/vendedoras/ventas', verifyToken, (req, res) => {
    try {
        if (req.user.tipo !== 'vendedora') {
            return res.status(403).json({ error: 'No autorizado' });
        }
        
        const { venta } = req.body;
        
        if (!venta) {
            return res.status(400).json({ error: 'Datos de venta requeridos' });
        }
        
        const nuevaVenta = {
            id: `s_${Date.now()}`,
            ...venta,
            vendedoraId: req.user.id,
            vendedoraNombre: venta.vendedora,
            fecha: new Date().toISOString(),
            sincronizada: true
        };
        
        Database.ventas.push(nuevaVenta);
        
        if (venta.productos) {
            venta.productos.forEach(item => {
                const producto = Database.productos.find(p => p.id === item.id);
                if (producto) {
                    producto.stock -= item.cantidad;
                    producto.status = producto.stock <= producto.minStock ? 'bajo stock' : 'activo';
                }
            });
        }
        
        res.json({
            success: true,
            venta: nuevaVenta
        });
        
    } catch (error) {
        console.error('Error registrando venta:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// ============ RUTAS PARA DUEÑO ============

// OBTENER TODAS LAS VENDEDORAS (GET /api/dueno/vendedoras) - ESTILO SIMPLE
app.get('/api/dueno/vendedoras', (req, res) => {
    console.log('👩‍💼 Enviando lista de vendedoras');
    const vendedorasSinPassword = Database.vendedoras.map(v => ({
        id: v.id,
        nombre: v.nombre,
        usuario: v.usuario,
        status: v.status,
        tienda: v.tienda
    }));
    res.json(vendedorasSinPassword);
});

// CREAR VENDEDORA (POST /api/dueno/vendedoras) - ESTILO SIMPLE
app.post('/api/dueno/vendedoras', async (req, res) => {
    console.log('👩‍💼 Crear vendedora:', req.body);
    
    const { nombre, usuario, password, tienda } = req.body;
    
    if (!nombre || !usuario || !password) {
        return res.status(400).json({ 
            error: 'Nombre, usuario y contraseña son obligatorios' 
        });
    }
    
    const existe = Database.vendedoras.find(v => v.usuario === usuario);
    if (existe) {
        return res.status(400).json({ error: 'El usuario ya existe' });
    }
    
    const nuevaVendedora = {
        id: `v_${Date.now()}`,
        nombre,
        usuario,
        password: await bcrypt.hash(password, SALT_ROUNDS),
        status: 'activa',
        tienda: tienda || 'Sin tienda',
        ventasHoy: 0,
        fechaCreacion: new Date().toISOString()
    };
    
    Database.vendedoras.push(nuevaVendedora);
    console.log('✅ Vendedora creada:', nuevaVendedora.nombre);
    
    res.json({
        success: true,
        vendedora: {
            id: nuevaVendedora.id,
            nombre: nuevaVendedora.nombre,
            usuario: nuevaVendedora.usuario,
            status: nuevaVendedora.status,
            tienda: nuevaVendedora.tienda
        }
    });
});

// ACTUALIZAR VENDEDORA (PUT /api/dueno/vendedoras/:id) - ESTILO SIMPLE
app.put('/api/dueno/vendedoras/:id', async (req, res) => {
    console.log('✏️ Actualizar vendedora:', req.params.id, req.body);
    
    const { id } = req.params;
    const { nombre, usuario, password, status, tienda } = req.body;
    
    const index = Database.vendedoras.findIndex(v => v.id === id);
    
    if (index === -1) {
        return res.status(404).json({ error: 'Vendedora no encontrada' });
    }
    
    if (usuario) {
        const existe = Database.vendedoras.find(v => 
            v.usuario === usuario && v.id !== id
        );
        if (existe) {
            return res.status(400).json({ error: 'El nombre de usuario ya existe' });
        }
    }
    
    Database.vendedoras[index] = {
        ...Database.vendedoras[index],
        nombre: nombre || Database.vendedoras[index].nombre,
        usuario: usuario || Database.vendedoras[index].usuario,
        password: password ? await bcrypt.hash(password, SALT_ROUNDS) : Database.vendedoras[index].password,
        status: status || Database.vendedoras[index].status,
        tienda: tienda || Database.vendedoras[index].tienda
    };
    
    res.json({
        success: true,
        vendedora: {
            id: Database.vendedoras[index].id,
            nombre: Database.vendedoras[index].nombre,
            usuario: Database.vendedoras[index].usuario,
            status: Database.vendedoras[index].status,
            tienda: Database.vendedoras[index].tienda
        }
    });
});

// ELIMINAR VENDEDORA (DELETE /api/dueno/vendedoras/:id) - ESTILO SIMPLE
app.delete('/api/dueno/vendedoras/:id', (req, res) => {
    console.log('🗑️ Eliminar vendedora:', req.params.id);
    
    const { id } = req.params;
    const index = Database.vendedoras.findIndex(v => v.id === id);
    
    if (index === -1) {
        return res.status(404).json({ error: 'Vendedora no encontrada' });
    }
    
    Database.vendedoras.splice(index, 1);
    res.json({ success: true });
});

// OBTENER PRODUCTOS PARA DUEÑO (GET /api/dueno/productos) - ESTILO SIMPLE
app.get('/api/dueno/productos', (req, res) => {
    console.log('📦 Enviando productos al dueño');
    res.json(Database.productos);
});

// ACTUALIZAR PRODUCTO (PUT /api/dueno/productos/:id) - ESTILO SIMPLE
app.put('/api/dueno/productos/:id', (req, res) => {
    console.log('✏️ Actualizar producto:', req.params.id, req.body);
    
    const { id } = req.params;
    const { nombre, categoria, precio, stock, minStock } = req.body;
    
    const index = Database.productos.findIndex(p => p.id === id);
    
    if (index === -1) {
        return res.status(404).json({ error: 'Producto no encontrado' });
    }
    
    Database.productos[index] = {
        ...Database.productos[index],
        nombre: nombre || Database.productos[index].nombre,
        categoria: categoria || Database.productos[index].categoria,
        precio: precio !== undefined ? parseFloat(precio) : Database.productos[index].precio,
        stock: stock !== undefined ? parseInt(stock) : Database.productos[index].stock,
        minStock: minStock !== undefined ? parseInt(minStock) : Database.productos[index].minStock
    };
    
    Database.productos[index].status = 
        Database.productos[index].stock <= Database.productos[index].minStock 
        ? 'bajo stock' 
        : 'activo';
    
    console.log('✅ Producto actualizado:', Database.productos[index]);
    res.json({ success: true, producto: Database.productos[index] });
});

// ============ RUTAS PARA DUEÑO CON JWT ============

// Obtener todas las vendedoras (con JWT)
app.get('/api/owner/vendedoras', verifyToken, (req, res) => {
    try {
        if (req.user.tipo !== 'owner') {
            return res.status(403).json({ error: 'No autorizado' });
        }
        
        const vendedoras = Database.vendedoras.map(v => ({
            ...v,
            password: undefined
        }));
        
        res.json(vendedoras);
        
    } catch (error) {
        console.error('Error obteniendo vendedoras:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Crear vendedora (con JWT)
app.post('/api/owner/vendedoras', verifyToken, async (req, res) => {
    try {
        if (req.user.tipo !== 'owner') {
            return res.status(403).json({ error: 'No autorizado' });
        }
        
        const { nombre, usuario, password, tienda } = req.body;
        
        if (!nombre || !usuario || !password) {
            return res.status(400).json({ error: 'Nombre, usuario y contraseña requeridos' });
        }
        
        const existe = Database.vendedoras.find(v => 
            v.usuario.toLowerCase() === usuario.toLowerCase()
        );
        
        if (existe) {
            return res.status(400).json({ error: 'El nombre de usuario ya existe' });
        }
        
        const nuevaVendedora = {
            id: `v_${Date.now()}`,
            nombre,
            usuario,
            password: await bcrypt.hash(password, SALT_ROUNDS),
            status: 'activa',
            tienda: tienda || 'Sin asignar',
            ventasHoy: 0,
            fechaCreacion: new Date().toISOString()
        };
        
        Database.vendedoras.push(nuevaVendedora);
        
        res.json({
            success: true,
            vendedora: {
                ...nuevaVendedora,
                password: undefined
            }
        });
        
    } catch (error) {
        console.error('Error creando vendedora:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Actualizar vendedora (con JWT)
app.put('/api/owner/vendedoras/:id', verifyToken, async (req, res) => {
    try {
        if (req.user.tipo !== 'owner') {
            return res.status(403).json({ error: 'No autorizado' });
        }
        
        const { id } = req.params;
        const { nombre, usuario, password, status, tienda } = req.body;
        
        const index = Database.vendedoras.findIndex(v => v.id === id);
        
        if (index === -1) {
            return res.status(404).json({ error: 'Vendedora no encontrada' });
        }
        
        const existe = Database.vendedoras.find(v => 
            v.usuario.toLowerCase() === usuario.toLowerCase() && 
            v.id !== id
        );
        
        if (existe) {
            return res.status(400).json({ error: 'El nombre de usuario ya existe' });
        }
        
        Database.vendedoras[index] = {
            ...Database.vendedoras[index],
            nombre: nombre || Database.vendedoras[index].nombre,
            usuario: usuario || Database.vendedoras[index].usuario,
            status: status || Database.vendedoras[index].status,
            tienda: tienda || Database.vendedoras[index].tienda,
            ...(password && { password: await bcrypt.hash(password, SALT_ROUNDS) })
        };
        
        res.json({
            success: true,
            vendedora: {
                ...Database.vendedoras[index],
                password: undefined
            }
        });
        
    } catch (error) {
        console.error('Error actualizando vendedora:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Eliminar vendedora (con JWT)
app.delete('/api/owner/vendedoras/:id', verifyToken, (req, res) => {
    try {
        if (req.user.tipo !== 'owner') {
            return res.status(403).json({ error: 'No autorizado' });
        }
        
        const { id } = req.params;
        const index = Database.vendedoras.findIndex(v => v.id === id);
        
        if (index === -1) {
            return res.status(404).json({ error: 'Vendedora no encontrada' });
        }
        
        Database.vendedoras.splice(index, 1);
        
        res.json({ success: true });
        
    } catch (error) {
        console.error('Error eliminando vendedora:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Obtener todos los productos (con JWT)
app.get('/api/owner/productos', verifyToken, (req, res) => {
    try {
        if (req.user.tipo !== 'owner') {
            return res.status(403).json({ error: 'No autorizado' });
        }
        
        res.json(Database.productos);
        
    } catch (error) {
        console.error('Error obteniendo productos:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Crear producto
app.post('/api/owner/productos', verifyToken, (req, res) => {
    try {
        if (req.user.tipo !== 'owner') {
            return res.status(403).json({ error: 'No autorizado' });
        }
        
        const { nombre, categoria, precio, stock, minStock } = req.body;
        
        if (!nombre || !categoria || !precio || stock === undefined) {
            return res.status(400).json({ error: 'Todos los campos son requeridos' });
        }
        
        const nuevoProducto = {
            id: `p_${Date.now()}`,
            nombre,
            categoria,
            precio: parseFloat(precio),
            stock: parseInt(stock),
            minStock: parseInt(minStock || 5),
            status: parseInt(stock) <= parseInt(minStock || 5) ? 'bajo stock' : 'activo',
            fechaCreacion: new Date().toISOString()
        };
        
        Database.productos.push(nuevoProducto);
        
        res.json({
            success: true,
            producto: nuevoProducto
        });
        
    } catch (error) {
        console.error('Error creando producto:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Actualizar producto (con JWT)
app.put('/api/owner/productos/:id', verifyToken, (req, res) => {
    try {
        if (req.user.tipo !== 'owner') {
            return res.status(403).json({ error: 'No autorizado' });
        }
        
        const { id } = req.params;
        const { nombre, categoria, precio, stock, minStock } = req.body;
        
        const index = Database.productos.findIndex(p => p.id === id);
        
        if (index === -1) {
            return res.status(404).json({ error: 'Producto no encontrado' });
        }
        
        Database.productos[index] = {
            ...Database.productos[index],
            nombre: nombre || Database.productos[index].nombre,
            categoria: categoria || Database.productos[index].categoria,
            precio: precio !== undefined ? parseFloat(precio) : Database.productos[index].precio,
            stock: stock !== undefined ? parseInt(stock) : Database.productos[index].stock,
            minStock: minStock !== undefined ? parseInt(minStock) : Database.productos[index].minStock
        };
        
        Database.productos[index].status = 
            Database.productos[index].stock <= Database.productos[index].minStock 
            ? 'bajo stock' 
            : 'activo';
        
        res.json({
            success: true,
            producto: Database.productos[index]
        });
        
    } catch (error) {
        console.error('Error actualizando producto:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Eliminar producto
app.delete('/api/owner/productos/:id', verifyToken, (req, res) => {
    try {
        if (req.user.tipo !== 'owner') {
            return res.status(403).json({ error: 'No autorizado' });
        }
        
        const { id } = req.params;
        const index = Database.productos.findIndex(p => p.id === id);
        
        if (index === -1) {
            return res.status(404).json({ error: 'Producto no encontrado' });
        }
        
        Database.productos.splice(index, 1);
        
        res.json({ success: true });
        
    } catch (error) {
        console.error('Error eliminando producto:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Obtener ventas
app.get('/api/owner/ventas', verifyToken, (req, res) => {
    try {
        if (req.user.tipo !== 'owner') {
            return res.status(403).json({ error: 'No autorizado' });
        }
        
        const { fecha, vendedora } = req.query;
        let ventas = [...Database.ventas];
        
        if (fecha) {
            const fechaFiltro = new Date(fecha).toISOString().split('T')[0];
            ventas = ventas.filter(v => v.fecha.startsWith(fechaFiltro));
        }
        
        if (vendedora) {
            ventas = ventas.filter(v => 
                v.vendedoraNombre.toLowerCase().includes(vendedora.toLowerCase())
            );
        }
        
        res.json(ventas);
        
    } catch (error) {
        console.error('Error obteniendo ventas:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// ============ CÓDIGOS DE SINCRONIZACIÓN ============

// Generar código de sincronización
app.post('/api/owner/sync-code', verifyToken, (req, res) => {
    try {
        if (req.user.tipo !== 'owner') {
            return res.status(403).json({ error: 'No autorizado' });
        }
        
        const syncCode = {
            code: `SYNC_${Date.now()}_${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
            productos: Database.productos,
            vendedoras: Database.vendedoras.map(v => ({
                id: v.id,
                usuario: v.usuario,
                nombre: v.nombre,
                status: v.status
            })),
            timestamp: Date.now(),
            expiresIn: Date.now() + (5 * 60 * 1000)
        };
        
        Database.syncCodes.push(syncCode);
        Database.syncCodes = Database.syncCodes.filter(c => c.expiresIn > Date.now());
        
        res.json({
            success: true,
            syncCode: syncCode.code,
            expiresIn: 300
        });
        
    } catch (error) {
        console.error('Error generando código sync:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Validar código de sincronización
app.post('/api/vendedoras/validate-sync', (req, res) => {
    try {
        const { code } = req.body;
        
        const syncCode = Database.syncCodes.find(c => c.code === code && c.expiresIn > Date.now());
        
        if (!syncCode) {
            return res.status(404).json({ error: 'Código inválido o expirado' });
        }
        
        res.json({
            valid: true,
            productos: syncCode.productos,
            vendedoras: syncCode.vendedoras
        });
        
    } catch (error) {
        console.error('Error validando código sync:', error);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// ============ INICIAR SERVIDOR ============

app.listen(PORT, () => {
    console.log('\n🚀===========================================');
    console.log('✅ SERVIDOR COMPLETO INICIADO');
    console.log('=============================================');
    console.log(`🔗 URL: http://localhost:${PORT}`);
    console.log('📅 Fecha:', new Date().toLocaleString());
    console.log('\n📊 DATOS DE PRUEBA:');
    console.log('   👤 Dueño: admin / admin123');
    console.log('   👩‍💼 Vendedoras:');
    console.log('     - maria_g / 123456');
    console.log('     - ana_r / 123456');
    console.log('     - laura_m / 123456');
    console.log('   📦 Productos:', Database.productos.length, 'productos');
    console.log('\n📡 ENDPOINTS ESTILO SIMPLE:');
    console.log('   POST /api/login - Login vendedoras');
    console.log('   GET  /api/productos - Productos vendedoras');
    console.log('   GET  /api/dueno/vendedoras - Lista vendedoras');
    console.log('   POST /api/dueno/vendedoras - Crear vendedora');
    console.log('   PUT  /api/dueno/vendedoras/:id - Actualizar');
    console.log('   DELETE /api/dueno/vendedoras/:id - Eliminar');
    console.log('   GET  /api/dueno/productos - Productos dueño');
    console.log('   PUT  /api/dueno/productos/:id - Actualizar producto');
    console.log('\n📡 ENDPOINTS CON JWT:');
    console.log('   POST /api/auth/login - Login con token');
    console.log('   POST /api/owner/login - Login dueño');
    console.log('   GET/POST /api/owner/vendedoras - CRUD con token');
    console.log('   GET/POST /api/owner/productos - CRUD con token');
    console.log('   GET /api/owner/ventas - Ventas');
    console.log('   POST /api/vendedoras/sync - Sincronización');
    console.log('   POST /api/owner/sync-code - Generar código');
    console.log('=============================================\n');
});

// Manejo de errores
app.use((err, req, res, next) => {
    console.error('❌ Error:', err.stack);
    res.status(500).json({ error: 'Algo salió mal!' });
});

// 404
app.use((req, res) => {
    console.log('❓ Ruta no encontrada:', req.method, req.url);
    res.status(404).json({ error: 'Ruta no encontrada' });
});