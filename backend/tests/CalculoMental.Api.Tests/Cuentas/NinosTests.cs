using System.Text.Json;
using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Api.Tests.Cuentas;

/// <summary>Guardar y traer lo de cada niño entre dos dispositivos. El JSON se escribe a mano: es el contrato con la app.</summary>
public sealed class NinosTests : IDisposable
{
    private const string Correo = "familia@ejemplo.com";
    private const string Nino = "0123456789abcdef";
    private const string Hermana = "fedcba9876543210";
    private readonly CasaDePrueba _casa = new();

    public void Dispose() => _casa.Dispose();

    [Fact]
    public async Task Lo_que_se_guarda_en_un_dispositivo_llega_igual_al_otro()
    {
        var tablet = await _casa.EntrarAsync(Correo);
        var telefono = await _casa.EntrarAsync(Correo, "IPhone");
        const string progreso = """{ "dibujo": "nube", "datos": { "progreso:Dobles": "{\"nivel\":3,\"recientes\":[]}", "diario": "[{\"cuenta\":\"8 + 5 = ¿?\"}]" } }""";

        var guardado = await GuardarAsync(tablet, Nino, 0, progreso);

        Assert.Equal((200, 1), (guardado.Estado, guardado.Numero("version")));
        var resumen = Assert.Single((await VerAsync(telefono)).Cuerpo.GetProperty("ninos").EnumerateArray());
        Assert.Equal((Nino, 1, false), (resumen.GetProperty("id").GetString(), resumen.GetProperty("version").GetInt32(), resumen.GetProperty("quitado").GetBoolean()));
        Assert.Equal(_casa.Reloj.Ahora, resumen.GetProperty("guardadoEn").GetDateTimeOffset());

        var traido = await TraerAsync(telefono, Nino);
        Assert.Equal((200, 1), (traido.Estado, traido.Numero("version")));
        Assert.True(JsonElement.DeepEquals(JsonDocument.Parse(progreso).RootElement, traido.Cuerpo.GetProperty("progreso")));
        Assert.Equal("no-store", traido.Cabeceras.CacheControl?.ToString());
    }

    [Fact]
    public async Task Quien_partia_de_una_version_vieja_no_pisa_la_nueva()
    {
        var tablet = await _casa.EntrarAsync(Correo);
        var telefono = await _casa.EntrarAsync(Correo, "IPhone");
        await GuardarAsync(tablet, Nino, 0, Con("la primera"));
        Assert.Equal(2, (await GuardarAsync(tablet, Nino, 1, Con("la de la tablet"))).Numero("version"));

        Assert.Equal(409, (await GuardarAsync(telefono, Nino, 1, Con("la del teléfono"))).Estado);
        Assert.Equal(409, (await GuardarAsync(telefono, Nino, 0, Con("la del teléfono"))).Estado);
        Assert.Equal(409, (await GuardarAsync(telefono, Nino, 7, Con("la del teléfono"))).Estado);
        Assert.Equal("la de la tablet", DiarioDe(await TraerAsync(telefono, Nino)));

        // Cuando el adulto elige, se guarda sabiendo ya cuál había.
        Assert.Equal(3, (await GuardarAsync(telefono, Nino, 2, Con("la del teléfono"))).Numero("version"));
        Assert.Equal("la del teléfono", DiarioDe(await TraerAsync(tablet, Nino)));
    }

    [Fact]
    public async Task Dos_hermanos_en_dos_tablets_no_se_estorban()
    {
        var una = await _casa.EntrarAsync(Correo);
        var otra = await _casa.EntrarAsync(Correo);

        for (var partida = 0; partida < 3; partida++)
        {
            Assert.Equal(200, (await GuardarAsync(una, Nino, partida, Con($"niño {partida}"))).Estado);
            Assert.Equal(200, (await GuardarAsync(otra, Hermana, partida, Con($"hermana {partida}"))).Estado);
        }

        Assert.Equal(("niño 2", "hermana 2"), (DiarioDe(await TraerAsync(otra, Nino)), DiarioDe(await TraerAsync(una, Hermana))));
    }

    [Fact]
    public async Task De_muchos_que_guardan_a_la_vez_desde_la_misma_version_solo_entra_uno()
    {
        var llave = await _casa.EntrarAsync(Correo);
        await GuardarAsync(llave, Nino, 0, Con("antes"));

        var respuestas = await Task.WhenAll(Enumerable.Range(0, 40).Select(i => Task.Run(() => GuardarAsync(llave, Nino, 1, Con($"{i}")))));

        var ganador = Assert.Single(Enumerable.Range(0, 40), i => respuestas[i].Estado == 200);
        Assert.Equal(39, respuestas.Count(r => r.Estado == 409));
        Assert.Equal($"{ganador}", DiarioDe(await TraerAsync(llave, Nino)));
    }

    [Fact]
    public async Task Al_quitar_a_un_nino_se_borra_lo_suyo_y_los_demas_dispositivos_lo_saben()
    {
        var tablet = await _casa.EntrarAsync(Correo);
        var telefono = await _casa.EntrarAsync(Correo, "IPhone");
        await GuardarAsync(tablet, Nino, 0, Con("algo"));

        Assert.Equal(204, (await QuitarAsync(tablet, Nino, 1)).Estado);
        Assert.Equal(204, (await QuitarAsync(tablet, Nino, 1)).Estado); // la segunda vez no molesta
        Assert.Equal(204, (await QuitarAsync(tablet, Hermana, 1)).Estado); // ni si nunca estuvo

        var resumen = Assert.Single((await VerAsync(telefono)).Cuerpo.GetProperty("ninos").EnumerateArray());
        Assert.Equal((2, true), (resumen.GetProperty("version").GetInt32(), resumen.GetProperty("quitado").GetBoolean()));
        Assert.Equal(JsonValueKind.Null, (await TraerAsync(telefono, Nino)).Cuerpo.GetProperty("progreso").ValueKind);

        // Quien jugaba sin conexión no lo resucita sin querer; sí, si el adulto lo elige.
        Assert.Equal(409, (await GuardarAsync(telefono, Nino, 1, Con("más"))).Estado);
        Assert.Equal(3, (await GuardarAsync(telefono, Nino, 2, Con("más"))).Numero("version"));
    }

    [Fact]
    public async Task No_se_quita_a_quien_ha_jugado_despues_en_otro_sitio()
    {
        var llave = await _casa.EntrarAsync(Correo);
        await GuardarAsync(llave, Nino, 0, Con("una partida"));
        await GuardarAsync(llave, Nino, 1, Con("dos partidas"));

        Assert.Equal(409, (await QuitarAsync(llave, Nino, 1)).Estado);
        Assert.Equal("dos partidas", DiarioDe(await TraerAsync(llave, Nino)));
    }

    [Fact]
    public async Task Borrar_la_cuenta_se_lleva_tambien_a_los_ninos()
    {
        var tablet = await _casa.EntrarAsync(Correo);
        await GuardarAsync(tablet, Nino, 0, Con("algo"));

        Assert.Equal(204, (await _casa.PedirAsync(HttpMethod.Delete, "/mia", llave: tablet)).Estado);

        Assert.Empty(await _casa.Guardado.LeerNinosAsync(new Correo(Correo).Familia, TestContext.Current.CancellationToken));
        Assert.Empty((await VerAsync(await _casa.EntrarAsync(Correo))).Cuerpo.GetProperty("ninos").EnumerateArray());
    }

    [Fact]
    public async Task Una_familia_no_puede_ver_ni_cambiar_ni_quitar_a_los_ninos_de_otra()
    {
        var suya = await _casa.EntrarAsync(Correo);
        var ajena = await _casa.EntrarAsync("otra@ejemplo.com");
        await GuardarAsync(suya, Nino, 0, Con("lo suyo"));

        Assert.Empty((await VerAsync(ajena)).Cuerpo.GetProperty("ninos").EnumerateArray());
        Assert.Equal(404, (await TraerAsync(ajena, Nino)).Estado);
        Assert.Equal(409, (await GuardarAsync(ajena, Nino, 1, Con("intruso"))).Estado);
        Assert.Equal(204, (await QuitarAsync(ajena, Nino, 1)).Estado); // contesta lo mismo que si no existiera

        // El mismo identificador en otra cuenta es otro niño.
        Assert.Equal(200, (await GuardarAsync(ajena, Nino, 0, Con("otro niño"))).Estado);
        Assert.Equal("lo suyo", DiarioDe(await TraerAsync(suya, Nino)));
    }

    [Fact]
    public async Task Una_cuenta_no_puede_llenar_la_base_de_datos()
    {
        var llave = await _casa.EntrarAsync(Correo);
        for (var i = 0; i < NinoGuardado.MaximoPorCuenta; i++)
        {
            Assert.Equal(200, (await GuardarAsync(llave, $"{i:x16}", 0, Con("algo"))).Estado);
        }

        Assert.Equal(422, (await GuardarAsync(llave, Nino, 0, Con("uno más"))).Estado);
        await QuitarAsync(llave, $"{0:x16}", 1);
        Assert.Equal(422, (await GuardarAsync(llave, Nino, 0, Con("quitar y poner tampoco"))).Estado);

        // Quien ya está puede seguir guardando, y repetir el primero no se confunde con que no quepa.
        Assert.Equal(200, (await GuardarAsync(llave, $"{1:x16}", 1, Con("otra partida"))).Estado);
        Assert.Equal(409, (await GuardarAsync(llave, $"{2:x16}", 0, Con("repetido"))).Estado);
    }

    [Theory]
    [InlineData("")]
    [InlineData("null")]
    [InlineData("[]")]
    [InlineData("""{ "dibujo": "nube" }""")]
    [InlineData("""{ "datos": {} }""")]
    [InlineData("""{ "dibujo": null, "datos": {} }""")]
    [InlineData("""{ "dibujo": "nube", "datos": null }""")]
    [InlineData("""{ "dibujo": "nube", "datos": { "diario": null } }""")]
    [InlineData("""{ "dibujo": "nube", "datos": { "diario": 3 } }""")]
    [InlineData("""{ "dibujo": "nube", "datos": { "diario": { "a": 1 } } }""")]
    [InlineData("""{ "dibujo": "Un Nombre", "datos": {} }""")]
    [InlineData("""{ "dibujo": "nube\n", "datos": {} }""")]
    [InlineData("""{ "dibujo": "nube", "datos": { "ninos": "[]" } }""")]
    [InlineData("""{ "dibujo": "nube", "datos": { "nino:2:diario": "[]" } }""")]
    [InlineData("""{ "dibujo": "nube", "datos": { "": "x" } }""")]
    [InlineData("""{ "dibujo": "nube", "datos": { "../otro": "x" } }""")]
    [InlineData("""{ "dibujo": "nube", "datos": { "diario\n": "x" } }""")]
    [InlineData("""{ "dibujo": "nube", "datos": { "diario": "sin cerrar""")]
    public async Task Lo_que_no_es_de_un_nino_da_400_y_no_se_guarda(string json)
    {
        var llave = await _casa.EntrarAsync(Correo);

        Assert.Equal(400, (await GuardarAsync(llave, Nino, 0, json)).Estado);

        Assert.Equal(404, (await TraerAsync(llave, Nino)).Estado);
    }

    [Fact]
    public async Task Cabe_un_nino_que_juega_mucho_pero_no_cualquier_cosa()
    {
        var llave = await _casa.EntrarAsync(Correo);
        var justo = new string('"', Progreso.MaximoDeLetras - "diario".Length);

        Assert.Equal(200, (await GuardarAsync(llave, Nino, 0, Con(justo))).Estado);
        Assert.Equal(justo, DiarioDe(await TraerAsync(llave, Nino)));
        Assert.Equal(400, (await GuardarAsync(llave, Nino, 1, Con(justo + "x"))).Estado);

        var muchos = JsonSerializer.Serialize(new { dibujo = "nube", datos = Enumerable.Range(0, Progreso.MaximoDeDatos + 1).ToDictionary(i => $"d{i}", _ => "x") });
        Assert.Equal(400, (await GuardarAsync(llave, Nino, 1, muchos)).Estado);
    }

    [Theory]
    [InlineData("PUT", "/0123456789abcdeg/desde/0")]
    [InlineData("PUT", "/0123456789abcde/desde/0")]
    [InlineData("PUT", "/0123456789abcde%0A/desde/0")]
    [InlineData("PUT", "/0123456789abcdef%0A/desde/0")]
    [InlineData("PUT", "/..%2F..%2Fcuenta000/desde/0")]
    [InlineData("PUT", "/0123456789abcdef/desde/-1")]
    [InlineData("PUT", "/0123456789abcdef/desde/99999999999")]
    [InlineData("DELETE", "/0123456789abcdef/desde/0")]
    [InlineData("GET", "/cuenta")]
    public async Task Un_nino_o_una_version_que_no_pueden_existir_dan_404(string metodo, string ruta)
    {
        var llave = await _casa.EntrarAsync(Correo);

        Assert.Equal(404, (await _casa.PedirAsync(new HttpMethod(metodo), $"/mia/ninos{ruta}", metodo == "PUT" ? Con("x") : null, llave)).Estado);
    }

    [Fact]
    public async Task Sin_sesion_no_se_llega_a_leer_lo_que_mandan()
    {
        // Con el cuerpo roto contestaría 400 si lo leyera antes de mirar la sesión.
        Assert.Equal(401, (await GuardarAsync("nada", Nino, 0, "{ roto")).Estado);
    }

    private static string Con(string diario) => JsonSerializer.Serialize(new { dibujo = "nube", datos = new { diario } });

    private static string? DiarioDe(Respuesta traido) => traido.Cuerpo.GetProperty("progreso").GetProperty("datos").GetProperty("diario").GetString();

    private Task<Respuesta> VerAsync(string llave) => _casa.PedirAsync(HttpMethod.Get, "/mia/ninos", llave: llave);

    private Task<Respuesta> TraerAsync(string llave, string id) => _casa.PedirAsync(HttpMethod.Get, $"/mia/ninos/{id}", llave: llave);

    private Task<Respuesta> GuardarAsync(string llave, string id, int partiaDe, string json) =>
        _casa.PedirAsync(HttpMethod.Put, $"/mia/ninos/{id}/desde/{partiaDe}", json, llave);

    private Task<Respuesta> QuitarAsync(string llave, string id, int partiaDe) =>
        _casa.PedirAsync(HttpMethod.Delete, $"/mia/ninos/{id}/desde/{partiaDe}", llave: llave);
}
