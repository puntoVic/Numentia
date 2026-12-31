using System.Net;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using CalculoMental.Application.Cuentas;
using CalculoMental.Domain.Cuentas;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace CalculoMental.Api.Tests.Cuentas;

/// <summary>Lo que intentaría alguien que no es de la familia.</summary>
public sealed class AtaquesTests : IDisposable
{
    private const string Victima = "victima@ejemplo.com";
    private const string Atacante = "atacante@ejemplo.com";
    private readonly CasaDePrueba _casa = new();

    public void Dispose() => _casa.Dispose();

    [Fact]
    public async Task Probar_codigos_se_acaba_a_los_cinco()
    {
        var peticion = (await _casa.PedirCodigoAsync(Victima)).Texto("peticion");
        for (var quedan = 4; quedan >= 0; quedan--)
        {
            var fallo = await _casa.EntrarAsync(Victima, peticion, _casa.Equivocado(Victima));
            Assert.Equal((422, quedan == 0 ? "Agotado" : "Equivocado", quedan), (fallo.Estado, fallo.Texto("motivo"), fallo.Numero("intentosQueQuedan")));
        }

        Assert.Equal("Agotado", (await _casa.EntrarAsync(Victima, peticion, _casa.Cartero.Ultimo(Victima))).Texto("motivo"));
    }

    [Fact]
    public async Task Probar_muchos_a_la_vez_no_da_mas_intentos()
    {
        var peticion = (await _casa.PedirCodigoAsync(Victima)).Texto("peticion");
        var malo = _casa.Equivocado(Victima);

        var fallos = await Task.WhenAll(Enumerable.Range(0, 60).Select(_ => Task.Run(() => _casa.EntrarAsync(Victima, peticion, malo))));

        Assert.Equal(4, fallos.Count(f => f.Texto("motivo") == "Equivocado"));
        Assert.Equal(56, fallos.Count(f => f.Texto("motivo") == "Agotado"));
    }

    [Fact]
    public async Task Usar_el_mismo_codigo_muchas_veces_a_la_vez_abre_una_sola_sesion()
    {
        var peticion = (await _casa.PedirCodigoAsync(Victima)).Texto("peticion");
        var bueno = _casa.Cartero.Ultimo(Victima);

        var respuestas = await Task.WhenAll(Enumerable.Range(0, 40).Select(_ => Task.Run(() => _casa.EntrarAsync(Victima, peticion, bueno))));

        Assert.Single(respuestas, r => r.Estado == 200);
        Assert.Single(await _casa.Guardado.LeerSesionesAsync(new Correo(Victima).Familia, TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task Un_codigo_visto_de_reojo_no_sirve_en_otro_dispositivo()
    {
        var peticion = (await _casa.PedirCodigoAsync(Victima)).Texto("peticion");
        var visto = _casa.Cartero.Ultimo(Victima);

        var ajena = await _casa.EntrarAsync(Victima, new string('a', 32), visto);

        Assert.Equal((422, "Caducado"), (ajena.Estado, ajena.Texto("motivo")));
        Assert.Equal(200, (await _casa.EntrarAsync(Victima, peticion, visto)).Estado);
    }

    [Fact]
    public async Task Pedir_un_codigo_con_el_correo_de_otro_no_le_estropea_el_suyo()
    {
        var suya = (await _casa.PedirCodigoAsync(Victima)).Texto("peticion");
        var suyo = _casa.Cartero.Ultimo(Victima);

        var ajena = (await _casa.PedirCodigoAsync(Victima, "198.51.100.20")).Texto("peticion");
        for (var i = 0; i < 6; i++)
        {
            await _casa.EntrarAsync(Victima, ajena, _casa.Equivocado(Victima));
        }

        Assert.Equal(200, (await _casa.EntrarAsync(Victima, suya, suyo)).Estado);
    }

    [Fact]
    public async Task Colgar_a_medias_no_da_correos_de_mas()
    {
        var entrar = new EntrarConCorreo(_casa.Guardado, new CarteroAlQueCuelgan(), new CuentasOpciones(), _casa.Reloj);
        for (var i = 0; i < 3; i++)
        {
            await Assert.ThrowsAsync<OperationCanceledException>(() => entrar.PedirCodigoAsync(new Correo(Victima), TestContext.Current.CancellationToken));
        }

        Assert.Equal(429, (await _casa.PedirCodigoAsync(Victima)).Estado);
    }

    [Fact]
    public async Task El_codigo_de_una_cuenta_no_abre_otra()
    {
        var mia = (await _casa.PedirCodigoAsync(Atacante)).Texto("peticion");
        await _casa.PedirCodigoAsync(Victima);

        Assert.Equal(422, (await _casa.EntrarAsync(Victima, mia, _casa.Cartero.Ultimo(Atacante))).Estado);
    }

    [Fact]
    public async Task Pedir_un_codigo_no_descubre_quien_tiene_cuenta()
    {
        await _casa.EntrarAsync(Victima);

        var con = await _casa.PedirCodigoAsync(Victima);
        var sin = await _casa.PedirCodigoAsync("nadie@ejemplo.com");
        var malCon = await _casa.EntrarAsync(Victima, con.Texto("peticion"), _casa.Equivocado(Victima));
        var malSin = await _casa.EntrarAsync("nadie@ejemplo.com", sin.Texto("peticion"), _casa.Equivocado("nadie@ejemplo.com"));

        Assert.Equal(Forma(con), Forma(sin));
        Assert.Equal(malCon.Estado, malSin.Estado);
        Assert.Equal(malCon.Texto("motivo"), malSin.Texto("motivo"));
        Assert.Equal(await LlenarAsync(Victima), await LlenarAsync("nadie@ejemplo.com"));

        static string Forma(Respuesta r) => $"{r.Estado} {string.Join(',', r.Cuerpo.EnumerateObject().Select(p => p.Name))}";

        async Task<string> LlenarAsync(string correo)
        {
            var estados = new List<int>();
            for (var i = 0; i < 4; i++)
            {
                estados.Add((await _casa.PedirCodigoAsync(correo)).Estado);
            }

            return string.Join(',', estados);
        }
    }

    [Fact]
    public async Task No_se_puede_llenar_el_correo_de_alguien()
    {
        for (var i = 0; i < 3; i++)
        {
            Assert.Equal(200, (await _casa.PedirCodigoAsync(Victima, $"203.0.113.{i}")).Estado);
        }

        var cuarto = await _casa.PedirCodigoAsync(Victima, "203.0.113.200");

        Assert.Equal((429, 3600), (cuarto.Estado, cuarto.Numero("esperaSegundos")));
        Assert.Equal(TimeSpan.FromHours(1), cuarto.Cabeceras.RetryAfter?.Delta);
        Assert.Equal(3, _casa.Cartero.Mandados);
    }

    [Fact]
    public async Task Pedir_muchos_a_la_vez_tampoco_pasa_de_tres()
    {
        var respuestas = await Task.WhenAll(Enumerable.Range(0, 30).Select(_ => Task.Run(() => _casa.PedirCodigoAsync(Victima))));

        Assert.Equal(3, respuestas.Count(r => r.Estado == 200));
        Assert.Equal(3, _casa.Cartero.Mandados);
    }

    [Fact]
    public async Task Hay_un_tope_diario_para_toda_la_app()
    {
        using var casa = new CasaDePrueba(("Cuentas:CorreosPorDia", "5"));
        for (var i = 0; i < 5; i++)
        {
            Assert.Equal(200, (await casa.PedirCodigoAsync($"familia{i}@ejemplo.com")).Estado);
        }

        Assert.Equal(503, (await casa.PedirCodigoAsync("otra@ejemplo.com")).Estado);
        Assert.Equal(5, casa.Cartero.Mandados);

        casa.Reloj.Ahora += TimeSpan.FromDays(1);
        Assert.Equal(200, (await casa.PedirCodigoAsync("otra@ejemplo.com")).Estado);
    }

    [Fact]
    public async Task Una_direccion_no_puede_gastar_los_codigos_de_todos_ni_estorba_a_quien_juega()
    {
        using var casa = new CasaDePrueba(("Cuentas:CodigosPorHoraYDireccion", "4"));
        for (var i = 0; i < 4; i++)
        {
            Assert.Equal(200, (await casa.PedirCodigoAsync($"familia{i}@ejemplo.com")).Estado);
        }

        Assert.Equal(429, (await casa.PedirCodigoAsync("otra@ejemplo.com")).Estado);
        Assert.Equal(200, (await casa.PedirCodigoAsync("otra@ejemplo.com", direccion: "198.51.100.20")).Estado);

        // El límite de los códigos no toca a lo demás.
        Assert.Equal(401, (await casa.PedirAsync(HttpMethod.Get, "/mia")).Estado);
    }

    [Fact]
    public async Task Una_familia_no_puede_ver_ni_cerrar_ni_borrar_lo_de_otra()
    {
        var suya = await _casa.EntrarAsync(Victima);
        var mia = await _casa.EntrarAsync(Atacante);
        var partes = suya.Split('.');
        var mias = mia.Split('.');

        // Con lo mío no se ve lo suyo, y sus datos con mi secreto no son una llave.
        Assert.Equal(Atacante, (await VerAsync(mia)).Texto("correo"));
        Assert.Equal(401, (await VerAsync($"{partes[0]}.{mias[1]}.{mias[2]}")).Estado);
        Assert.Equal(401, (await VerAsync($"{partes[0]}.{partes[1]}.{mias[2]}")).Estado);
        Assert.Equal(401, (await VerAsync($"{mias[0]}.{partes[1]}.{partes[2]}")).Estado);

        // Cerrar un dispositivo suyo desde mi cuenta contesta lo mismo que si no existiera, y no lo cierra.
        Assert.Equal(204, (await _casa.PedirAsync(HttpMethod.Delete, $"/mia/dispositivos/{partes[1]}", llave: mia)).Estado);
        Assert.Equal(204, (await _casa.PedirAsync(HttpMethod.Delete, "/mia", llave: mia)).Estado);
        Assert.Equal(Victima, (await VerAsync(suya)).Texto("correo"));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("nada")]
    [InlineData("..")]
    [InlineData("00000000000000000000000000000000.0000000000000000.0000000000000000000000000000000000000000000000000000000000000000")]
    [InlineData("correos.2027-01-10.x")]
    public async Task Sin_una_llave_de_verdad_no_se_pasa(string? llave)
    {
        var respuesta = await VerAsync(llave);

        Assert.Equal(401, respuesta.Estado);
        Assert.Equal("Bearer", respuesta.Cabeceras.WwwAuthenticate.ToString());
    }

    [Fact]
    public async Task Lo_que_hay_guardado_no_sirve_para_entrar()
    {
        var llave = await _casa.EntrarAsync(Victima);
        var peticion = (await _casa.PedirCodigoAsync(Victima)).Texto("peticion");
        var familia = new Correo(Victima).Familia;
        var cancelacion = TestContext.Current.CancellationToken;
        var sesion = Assert.Single(await _casa.Guardado.LeerSesionesAsync(familia, cancelacion));
        var acceso = await _casa.Guardado.LeerAccesoAsync(familia, cancelacion);

        Assert.DoesNotContain(llave.Split('.')[2], sesion.ToString());
        Assert.Equal(401, (await VerAsync($"{familia}.{sesion.Id}.{sesion.Huella}")).Estado);

        // Sin la clave, probar todos los códigos posibles contra la huella no encuentra ninguno.
        var huella = Assert.Single(acceso!.Valor.Pendientes).Huella;
        Assert.Equal(peticion, acceso.Valor.Pendientes[0].Peticion);
        Assert.DoesNotContain(Enumerable.Range(0, 1_000_000).AsParallel(), n => Huellas.De($"{familia}:{peticion}:{n:D6}") == huella);
    }

    [Theory]
    [InlineData("/codigo", "{}")]
    [InlineData("/codigo", """{ "correo": null }""")]
    [InlineData("/codigo", """{ "correo": "familia" }""")]
    [InlineData("/codigo", """{ "correo": "una@ejemplo.com, otra@ejemplo.com" }""")]
    [InlineData("/codigo", """{ "correo": "una@ejemplo.com\r\nBcc: otra@ejemplo.com" }""")]
    [InlineData("/codigo", """{ "correo": ["una@ejemplo.com", "otra@ejemplo.com"] }""")]
    [InlineData("/entrar", """{ "correo": "una@ejemplo.com", "peticion": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "codigo": "123456" }""")]
    [InlineData("/entrar", """{ "correo": "una@ejemplo.com", "peticion": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "codigo": "123456", "permiso": 0 }""")]
    [InlineData("/entrar", """{ "correo": "una@ejemplo.com", "peticion": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "codigo": "123456", "permiso": 2 }""")]
    [InlineData("/entrar", """{ "correo": "una@ejemplo.com", "peticion": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "codigo": "12345", "permiso": 1 }""")]
    [InlineData("/entrar", """{ "correo": "una@ejemplo.com", "peticion": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "codigo": 123456, "permiso": 1 }""")]
    [InlineData("/entrar", """{ "correo": "una@ejemplo.com", "peticion": "' OR 1=1", "codigo": "123456", "permiso": 1 }""")]
    public async Task Lo_que_no_tiene_la_forma_correcta_da_400_y_no_manda_nada(string ruta, string json)
    {
        Assert.Equal(400, (await _casa.PedirAsync(HttpMethod.Post, ruta, json)).Estado);
        Assert.Equal(0, _casa.Cartero.Mandados);
    }

    [Fact]
    public async Task Todo_lo_que_cuelga_de_mia_exige_una_sesion()
    {
        using var api = new WebApplicationFactory<Program>();
        var rutas = api.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .Where(e => e.RoutePattern.RawText!.Contains("/cuentas/mia", StringComparison.Ordinal)).ToList();
        Assert.Equal(8, rutas.Count);

        foreach (var ruta in rutas)
        {
            var metodo = ruta.Metadata.GetRequiredMetadata<HttpMethodMetadata>().HttpMethods.Single();
            using var peticion = new HttpRequestMessage(new HttpMethod(metodo), Regex.Replace(ruta.RoutePattern.RawText!, @"\{id:.*?\)\}", "0123456789abcdef").Replace("{version:int:min(0)}", "1", StringComparison.Ordinal).Replace("{version:int:min(1)}", "1", StringComparison.Ordinal));
            using var respuesta = await api.CreateClient().SendAsync(peticion, TestContext.Current.CancellationToken);
            Assert.Equal(HttpStatusCode.Unauthorized, respuesta.StatusCode);
        }
    }

    [Fact]
    public async Task Apagadas_no_existen_y_se_juega_igual()
    {
        using var api = new WebApplicationFactory<Program>().WithWebHostBuilder(web => web.UseEnvironment("Production"));
        using var cliente = api.CreateClient();
        var cancelacion = TestContext.Current.CancellationToken;

        using var codigo = await cliente.PostAsJsonAsync("/api/cuentas/codigo", new { correo = Victima }, cancelacion);
        using var lote = await cliente.PostAsJsonAsync("/api/motor/problemas/lote", new { reto = "Dobles", cantidad = 1 }, cancelacion);

        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.OK), (codigo.StatusCode, lote.StatusCode));
        Assert.Null(api.Services.GetService<BorrarSinUsar>()); // Ni limpian nada.
    }

    [Theory]
    [InlineData("", "https://cosmos.test", "https://correo.test", "numentia@ejemplo.com")]
    [InlineData("corta", "https://cosmos.test", "https://correo.test", "numentia@ejemplo.com")]
    [InlineData("una-clave-bastante-larga-para-las-pruebas", "", "https://correo.test", "numentia@ejemplo.com")]
    [InlineData("una-clave-bastante-larga-para-las-pruebas", "https://cosmos.test", "", "numentia@ejemplo.com")]
    [InlineData("una-clave-bastante-larga-para-las-pruebas", "https://cosmos.test", "https://correo.test", "")]
    public void En_produccion_no_arranca_a_medias(string clave, string cosmos, string correo, string remitente)
    {
        using var api = new WebApplicationFactory<Program>().WithWebHostBuilder(web => web
            .UseEnvironment("Production")
            .UseSetting("Cuentas:Activas", "true")
            .UseSetting("Cuentas:ClaveCodigos", clave)
            .UseSetting("CosmosDb:Endpoint", cosmos)
            .UseSetting("Cuentas:EndpointCorreo", correo)
            .UseSetting("Cuentas:Remitente", remitente));

        Assert.Throws<InvalidOperationException>(() => api.CreateClient());
    }

    private Task<Respuesta> VerAsync(string? llave) => _casa.PedirAsync(HttpMethod.Get, "/mia", llave: llave);

    /// <summary>El correo ya va de camino cuando quien lo pide corta la conexión.</summary>
    private sealed class CarteroAlQueCuelgan : ICartero
    {
        public Task EnviarCodigoAsync(Correo para, string codigo, CancellationToken cancelacion) => throw new OperationCanceledException();

        public Task AvisarDeBorradoAsync(Correo para, DateOnly dia, CancellationToken cancelacion) => throw new OperationCanceledException();
    }
}
