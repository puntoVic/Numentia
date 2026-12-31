using CalculoMental.Application.Cuentas;

namespace CalculoMental.Api.Tests.Cuentas;

/// <summary>Qué pasa con la cuenta de una familia que deja de jugar.</summary>
public sealed class SinUsarTests : IDisposable
{
    private const string Correo = "familia@ejemplo.com";
    private readonly CasaDePrueba _casa = new();

    public void Dispose() => _casa.Dispose();

    private static CancellationToken Cancelacion => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Se_avisa_una_vez_y_al_mes_se_borra_con_todo_lo_suyo()
    {
        await _casa.EntrarAsync(Correo);
        var empieza = _casa.Reloj.Ahora; // 10/01/2027

        var hecho = await PasarDiasAsync(400);

        var (para, dia) = Assert.Single(_casa.Cartero.Avisos);
        Assert.Equal((Correo, new DateOnly(2028, 1, 10)), (para, dia));
        Assert.Equal(empieza.AddDays(335), hecho.Single(h => h.Limpieza.Avisadas == 1).Cuando);
        Assert.Equal(empieza.AddDays(366), hecho.Single(h => h.Limpieza.Borradas == 1).Cuando);
        Assert.Null(await _casa.Guardado.LeerCuentaAsync(new Domain.Cuentas.Correo(Correo).Familia, Cancelacion));
    }

    [Fact]
    public async Task Mientras_se_use_no_se_avisa_ni_se_borra()
    {
        var llave = await _casa.EntrarAsync(Correo);
        for (var mes = 0; mes < 30; mes++)
        {
            var hecho = await PasarDiasAsync(30);
            Assert.All(hecho, h => Assert.Equal(new Limpieza(0, 0, 0), h.Limpieza));
            Assert.Equal(200, (await _casa.PedirAsync(HttpMethod.Get, "/mia", llave: llave)).Estado);
        }

        Assert.Empty(_casa.Cartero.Avisos);
    }

    [Fact]
    public async Task Si_vuelve_despues_del_aviso_se_queda_y_cuenta_otro_ano_entero()
    {
        await _casa.EntrarAsync(Correo);
        await PasarDiasAsync(364);
        Assert.Single(_casa.Cartero.Avisos);

        var llave = await _casa.EntrarAsync(Correo);
        await PasarDiasAsync(100);
        Assert.Equal(200, (await _casa.PedirAsync(HttpMethod.Get, "/mia", llave: llave)).Estado);

        var hecho = await PasarDiasAsync(367);
        Assert.Equal(2, _casa.Cartero.Avisos.Count);
        Assert.Single(hecho, h => h.Limpieza.Borradas == 1);
    }

    [Fact]
    public async Task Si_entra_justo_mientras_se_le_avisa_no_se_apunta_como_avisada()
    {
        await _casa.EntrarAsync(Correo);
        _casa.Reloj.Ahora += TimeSpan.FromDays(335);
        _casa.Cartero.AlAvisar = async _ => await _casa.EntrarAsync(Correo);

        await _casa.LimpiarAsync();

        var cuenta = await _casa.Guardado.LeerCuentaAsync(new Domain.Cuentas.Correo(Correo).Familia, Cancelacion);
        Assert.Equal((_casa.Reloj.Ahora, null), (cuenta!.VistaEn, cuenta.AvisadaEn));
    }

    [Fact]
    public async Task Si_el_correo_no_sale_no_se_borra_hasta_un_mes_despues_de_conseguirlo()
    {
        await _casa.EntrarAsync(Correo);
        _casa.Cartero.Estropeado = true;
        var averiado = await PasarDiasAsync(500);
        Assert.All(averiado, h => Assert.Equal((0, 0), (h.Limpieza.Borradas, h.Limpieza.Avisadas)));
        Assert.Equal(1, averiado[^1].Limpieza.SinAvisar);

        _casa.Cartero.Estropeado = false;
        Assert.DoesNotContain(await PasarDiasAsync(31), h => h.Limpieza.Borradas > 0);
        Assert.Equal(1, Assert.Single(await PasarDiasAsync(1)).Limpieza.Borradas);
    }

    [Fact]
    public async Task Un_aviso_que_no_sale_no_le_quita_el_correo_a_quien_quiere_entrar()
    {
        using var casa = new CasaDePrueba(("Cuentas:CorreosPorDia", "1"));
        await casa.EntrarAsync(Correo);
        casa.Reloj.Ahora += TimeSpan.FromDays(335);

        casa.Cartero.Estropeado = true;
        Assert.Equal(new Limpieza(0, 0, 1), await casa.LimpiarAsync());

        casa.Cartero.Estropeado = false;
        Assert.Equal(200, (await casa.PedirCodigoAsync("otra@ejemplo.com")).Estado);
    }

    [Fact]
    public async Task Los_avisos_van_poco_a_poco_y_respetan_el_tope_de_correos_del_dia()
    {
        const int Familias = BorrarSinUsar.MaximoDeAvisos + 5;
        using var casa = new CasaDePrueba(("Cuentas:CorreosPorDia", $"{Familias}"));
        for (var i = 0; i < Familias; i++)
        {
            await casa.EntrarAsync($"familia{i}@ejemplo.com");
        }

        casa.Reloj.Ahora += TimeSpan.FromDays(340);
        Assert.Equal(new Limpieza(0, BorrarSinUsar.MaximoDeAvisos, 5), await casa.LimpiarAsync());
        for (var i = 0; i < 5; i++)
        {
            Assert.Equal(200, (await casa.PedirCodigoAsync($"nueva{i}@ejemplo.com")).Estado); // Queda sitio para quien quiere entrar.
        }

        Assert.Equal(503, (await casa.PedirCodigoAsync("otra@ejemplo.com")).Estado);

        casa.Reloj.Ahora += TimeSpan.FromDays(1);
        for (var i = 0; i < Familias - 2; i++)
        {
            await casa.PedirCodigoAsync($"mas{i}@ejemplo.com");
        }

        Assert.Equal(new Limpieza(0, 2, 3), await casa.LimpiarAsync());
        Assert.Equal(casa.Cartero.Avisos.Count, casa.Cartero.Avisos.Select(a => a.Para).Distinct().Count()); // a nadie dos veces
    }

    [Fact]
    public async Task Al_dia_se_hace_una_sola_vez()
    {
        Assert.NotNull(await _casa.LimpiarAsync());
        Assert.Null(await _casa.LimpiarAsync());
    }

    [Fact]
    public async Task Se_hace_sola_al_minuto_de_encenderse_y_cada_seis_horas()
    {
        await _casa.EntrarAsync(Correo);
        _casa.Reloj.Ahora += TimeSpan.FromDays(335);

        Assert.Equal(TimeSpan.FromMinutes(1), await _casa.CumplirEsperaAsync());
        Assert.Equal(TimeSpan.FromHours(6), await _casa.CumplirEsperaAsync()); // Al empezar esta espera, la primera ya ha terminado.

        Assert.Single(_casa.Cartero.Avisos);
    }

    [Fact]
    public async Task Si_falla_se_sigue_jugando_y_se_vuelve_a_probar()
    {
        await _casa.EntrarAsync(Correo);
        _casa.Reloj.Ahora += TimeSpan.FromDays(335);
        _casa.Cartero.AlAvisar = _ => throw new InvalidOperationException("Algo que nadie esperaba.");

        await _casa.CumplirEsperaAsync();
        Assert.Equal(TimeSpan.FromHours(6), await _casa.CumplirEsperaAsync());
        Assert.Equal(200, (await _casa.PedirCodigoAsync("otra@ejemplo.com")).Estado);

        _casa.Cartero.AlAvisar = null;
        _casa.Reloj.Ahora += TimeSpan.FromDays(1);
        await _casa.CumplirEsperaAsync();
        await _casa.CumplirEsperaAsync();
        Assert.Equal(2, _casa.Cartero.Avisos.Count);
    }

    private async Task<List<(DateTimeOffset Cuando, Limpieza Limpieza)>> PasarDiasAsync(int dias)
    {
        var hecho = new List<(DateTimeOffset, Limpieza)>();
        for (var i = 0; i < dias; i++)
        {
            _casa.Reloj.Ahora += TimeSpan.FromDays(1);
            hecho.Add((_casa.Reloj.Ahora, (await _casa.LimpiarAsync())!));
        }

        return hecho;
    }
}
