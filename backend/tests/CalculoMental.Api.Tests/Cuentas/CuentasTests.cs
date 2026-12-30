namespace CalculoMental.Api.Tests.Cuentas;

/// <summary>Lo que hace una familia normal. El JSON se escribe a mano: es el contrato con la app.</summary>
public sealed class CuentasTests : IDisposable
{
    private const string Correo = "familia@ejemplo.com";
    private readonly CasaDePrueba _casa = new();

    public void Dispose() => _casa.Dispose();

    [Fact]
    public async Task La_primera_vez_crea_la_cuenta_y_despues_entra_en_la_misma()
    {
        var pedido = await _casa.PedirCodigoAsync("  Familia@Ejemplo.com ");
        Assert.Equal((200, 600), (pedido.Estado, pedido.Numero("valeSegundos")));
        Assert.Matches("^[0-9]{6}$", _casa.Cartero.Ultimo(Correo));

        var primera = await _casa.EntrarAsync(Correo, pedido.Texto("peticion"), _casa.Cartero.Ultimo(Correo));
        Assert.Equal((200, true), (primera.Estado, primera.Cuerpo.GetProperty("cuentaNueva").GetBoolean()));

        _casa.Reloj.Ahora += TimeSpan.FromDays(3);
        var otro = await _casa.PedirCodigoAsync(Correo);
        var segunda = await _casa.EntrarAsync(Correo, otro.Texto("peticion"), _casa.Cartero.Ultimo(Correo), "IPad");
        Assert.False(segunda.Cuerpo.GetProperty("cuentaNueva").GetBoolean());

        var cuenta = await VerAsync(segunda.Texto("llave"));
        Assert.Equal(Correo, cuenta.Texto("correo"));
        Assert.Equal(_casa.Reloj.Ahora - TimeSpan.FromDays(3), cuenta.Cuerpo.GetProperty("creadaEn").GetDateTimeOffset());
        Assert.Equal(1, cuenta.Cuerpo.GetProperty("permiso").GetProperty("version").GetInt32());
        Assert.Equal(
            [("IPad", true), ("Android", false)],
            cuenta.Cuerpo.GetProperty("dispositivos").EnumerateArray().Select(d => (d.GetProperty("tipo").GetString()!, d.GetProperty("esEste").GetBoolean())));
        Assert.Equal("no-store", cuenta.Cabeceras.CacheControl?.ToString());
    }

    [Fact]
    public async Task Salir_cierra_solo_este_dispositivo()
    {
        var tablet = await _casa.EntrarAsync(Correo);
        var telefono = await _casa.EntrarAsync(Correo, "IPhone");

        Assert.Equal(204, (await _casa.PedirAsync(HttpMethod.Delete, "/mia/sesion", llave: tablet)).Estado);

        Assert.Equal(401, (await VerAsync(tablet)).Estado);
        Assert.Equal(200, (await VerAsync(telefono)).Estado);
    }

    [Fact]
    public async Task Se_puede_cerrar_otro_dispositivo_de_la_misma_cuenta()
    {
        var perdida = await _casa.EntrarAsync(Correo);
        var telefono = await _casa.EntrarAsync(Correo, "IPhone");
        var id = (await VerAsync(telefono)).Cuerpo.GetProperty("dispositivos").EnumerateArray()
            .Single(d => !d.GetProperty("esEste").GetBoolean()).GetProperty("id").GetString();

        Assert.Equal(204, (await _casa.PedirAsync(HttpMethod.Delete, $"/mia/dispositivos/{id}", llave: telefono)).Estado);

        Assert.Equal(401, (await VerAsync(perdida)).Estado);
        Assert.Equal(1, (await VerAsync(telefono)).Cuerpo.GetProperty("dispositivos").GetArrayLength());
    }

    [Fact]
    public async Task Borrar_la_cuenta_lo_borra_todo_y_echa_a_todos_los_dispositivos()
    {
        var tablet = await _casa.EntrarAsync(Correo);
        var telefono = await _casa.EntrarAsync(Correo, "IPhone");
        var pendiente = await _casa.PedirCodigoAsync(Correo);
        var familia = new Domain.Cuentas.Correo(Correo).Familia;
        var cancelacion = TestContext.Current.CancellationToken;

        Assert.Equal(204, (await _casa.PedirAsync(HttpMethod.Delete, "/mia", llave: tablet)).Estado);

        Assert.Equal(401, (await VerAsync(tablet)).Estado);
        Assert.Equal(401, (await VerAsync(telefono)).Estado);
        Assert.Null(await _casa.Guardado.LeerCuentaAsync(familia, cancelacion));
        Assert.Empty(await _casa.Guardado.LeerSesionesAsync(familia, cancelacion));
        Assert.Null(await _casa.Guardado.LeerAccesoAsync(familia, cancelacion));

        // El código que quedaba pendiente no la resucita.
        Assert.Equal(422, (await _casa.EntrarAsync(Correo, pendiente.Texto("peticion"), _casa.Cartero.Ultimo(Correo))).Estado);
    }

    [Fact]
    public async Task La_sesion_dura_mientras_se_use_y_caduca_a_los_seis_meses_sin_usarla()
    {
        var llave = await _casa.EntrarAsync(Correo);
        for (var mes = 0; mes < 10; mes++)
        {
            _casa.Reloj.Ahora += TimeSpan.FromDays(30);
            Assert.Equal(200, (await VerAsync(llave)).Estado);
        }

        _casa.Reloj.Ahora += TimeSpan.FromDays(180);
        Assert.Equal(401, (await VerAsync(llave)).Estado);

        var cuenta = await _casa.Guardado.LeerCuentaAsync(new Domain.Cuentas.Correo(Correo).Familia, TestContext.Current.CancellationToken);
        Assert.Equal(_casa.Reloj.Ahora - TimeSpan.FromDays(180), cuenta?.VistaEn); // para saber cuáles no usa nadie
    }

    [Fact]
    public async Task Si_el_correo_no_sale_lo_dice_y_no_cuenta_como_pedido()
    {
        _casa.Cartero.Estropeado = true;
        for (var i = 0; i < 5; i++)
        {
            Assert.Equal(503, (await _casa.PedirCodigoAsync(Correo)).Estado);
        }

        _casa.Cartero.Estropeado = false;
        Assert.Equal(200, (await _casa.PedirCodigoAsync(Correo)).Estado);
    }

    [Fact]
    public async Task Si_el_segundo_codigo_no_sale_el_primero_sigue_valiendo()
    {
        var primero = await _casa.PedirCodigoAsync(Correo);
        _casa.Cartero.Estropeado = true;
        Assert.Equal(503, (await _casa.PedirCodigoAsync(Correo)).Estado);

        Assert.Equal(200, (await _casa.EntrarAsync(Correo, primero.Texto("peticion"), _casa.Cartero.Ultimo(Correo))).Estado);
    }

    [Fact]
    public async Task Se_puede_entrar_en_dos_dispositivos_que_piden_el_codigo_a_la_vez()
    {
        var tablet = await _casa.PedirCodigoAsync(Correo);
        var codigoTablet = _casa.Cartero.Ultimo(Correo);
        var telefono = await _casa.PedirCodigoAsync(Correo);
        var codigoTelefono = _casa.Cartero.Ultimo(Correo);

        Assert.Equal(200, (await _casa.EntrarAsync(Correo, tablet.Texto("peticion"), codigoTablet)).Estado);
        Assert.Equal(200, (await _casa.EntrarAsync(Correo, telefono.Texto("peticion"), codigoTelefono, "IPhone")).Estado);
    }

    [Fact]
    public async Task Una_averia_del_correo_no_gasta_el_tope_del_dia()
    {
        using var casa = new CasaDePrueba(("Cuentas:CorreosPorDia", "2"));
        casa.Cartero.Estropeado = true;
        for (var i = 0; i < 5; i++)
        {
            Assert.Equal(503, (await casa.PedirCodigoAsync($"familia{i}@ejemplo.com")).Estado);
        }

        casa.Cartero.Estropeado = false;
        Assert.Equal(200, (await casa.PedirCodigoAsync("familia1@ejemplo.com")).Estado);
        Assert.Equal(200, (await casa.PedirCodigoAsync("familia2@ejemplo.com")).Estado);
        Assert.Equal(503, (await casa.PedirCodigoAsync("familia3@ejemplo.com")).Estado);
    }

    [Fact]
    public async Task Con_muchos_dispositivos_se_cierra_el_que_lleva_mas_sin_usarse()
    {
        var primera = await _casa.EntrarAsync(Correo);
        var ultima = "";
        for (var i = 0; i < 20; i++)
        {
            _casa.Reloj.Ahora += TimeSpan.FromMinutes(1);
            ultima = await _casa.EntrarAsync(Correo);
        }

        Assert.Equal(401, (await VerAsync(primera)).Estado);
        Assert.Equal(20, (await VerAsync(ultima)).Cuerpo.GetProperty("dispositivos").GetArrayLength());
    }

    private Task<Respuesta> VerAsync(string llave) => _casa.PedirAsync(HttpMethod.Get, "/mia", llave: llave);
}
