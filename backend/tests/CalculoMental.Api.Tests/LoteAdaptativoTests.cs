using System.Net;
using System.Net.Http.Json;
using CalculoMental.Domain.Aprendizaje;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace CalculoMental.Api.Tests;

/// <summary>El lote de problemas por HTTP, tal como lo pide la tablet. El JSON se escribe a mano: es el contrato.</summary>
public sealed class LoteAdaptativoTests : IDisposable
{
    private const string Ruta = "/api/motor/problemas/lote";

    private static readonly DateTimeOffset Ahora = new(2026, 12, 22, 17, 0, 0, TimeSpan.Zero);

    private readonly WebApplicationFactory<Program> _api = new WebApplicationFactory<Program>().WithWebHostBuilder(web =>
        web.ConfigureTestServices(servicios => servicios.AddSingleton<TimeProvider>(new RelojParado())));

    public void Dispose() => _api.Dispose();

    // ── La app ya publicada: manda sus últimas respuestas y no sabe nada del dominio ──

    [Fact]
    public async Task La_app_publicada_sigue_subiendo_de_nivel()
    {
        var lote = await PedirAsync(new { reto = "SumasHasta20", nivel = 2, cantidad = 4, recientes = Respuestas(2, 5, correcto: true), evitar = Array.Empty<object>() });

        Assert.Equal((3, "Sube", 4), (lote.Nivel, lote.Cambio, lote.Problemas.Count));
        Assert.All(lote.Problemas, p => Assert.Equal(3, p.Nivel));
    }

    [Fact]
    public async Task La_app_publicada_sigue_bajando_de_nivel()
    {
        var lote = await PedirAsync(new { reto = "RestasHasta100", nivel = 3, cantidad = 4, recientes = Respuestas(3, 2, correcto: false) });

        Assert.Equal((2, "Baja"), (lote.Nivel, lote.Cambio));
    }

    [Fact]
    public async Task La_app_publicada_conserva_su_nivel_al_empezar()
    {
        var lote = await PedirAsync(new { reto = "Dobles", nivel = 4, cantidad = 4, recientes = Array.Empty<object>() });

        Assert.Equal((4, "SeMantiene"), (lote.Nivel, lote.Cambio));
    }

    [Fact]
    public async Task Un_ejercicio_dejado_a_medias_mucho_rato_no_bloquea_el_reto()
    {
        var lote = await PedirAsync(new { reto = "Dobles", nivel = 2, recientes = new[] { new { nivel = 2, correcto = true, tiempoMs = 2_700_000 } } });

        Assert.Equal((2, "SeMantiene"), (lote.Nivel, lote.Cambio));
    }

    // ── La app que guarda el dominio ──

    [Fact]
    public async Task Guardar_y_devolver_el_dominio_equivale_a_contarlo_todo_junto()
    {
        var primero = await PedirAsync(new { reto = "SumasHasta20", nivel = 1, recientes = Respuestas(1, 2, correcto: true) });
        var segundo = await PedirAsync(new { reto = "SumasHasta20", nivel = 1, recientes = Respuestas(1, 2, correcto: true), dominio = primero.Dominio });
        var junto = await PedirAsync(new { reto = "SumasHasta20", nivel = 1, recientes = Respuestas(1, 4, correcto: true) });

        Assert.Equal(Assert.Single(junto.Dominio), Assert.Single(segundo.Dominio));
        Assert.Equal(4, segundo.Dominio[0].Respuestas);
        Assert.Equal(Ahora, segundo.Dominio[0].PracticadaEn);
    }

    [Fact]
    public async Task Repetir_la_solicitud_tras_un_corte_no_cuenta_dos_veces()
    {
        var solicitud = new { reto = "SumasHasta20", nivel = 1, recientes = Respuestas(1, 3, correcto: true) };

        var una = await PedirAsync(solicitud);
        var otra = await PedirAsync(solicitud);

        Assert.Equal(una.Dominio, otra.Dominio);
    }

    [Fact]
    public async Task El_dibujo_se_retira_con_el_dominio_y_no_aparece_con_numeros_grandes()
    {
        async Task<string> ApoyoAsync(string reto, int aciertos) =>
            (await PedirAsync(new { reto, nivel = 1, recientes = Respuestas(1, aciertos, correcto: true) })).Apoyo;

        Assert.Equal("Completo", await ApoyoAsync("SumasHasta20", 0));
        Assert.Equal("Semitransparente", await ApoyoAsync("SumasHasta20", 3));
        Assert.Equal("Abstracto", await ApoyoAsync("SumasHasta20", 4));
        Assert.Equal("Abstracto", await ApoyoAsync("SumasHasta30", 0));
    }

    [Fact]
    public async Task La_primera_vez_empieza_por_lo_que_no_domina_y_sin_celebrarlo()
    {
        var nuevo = await PedirAsync(new { reto = "SumasHasta100" });
        var conBase = await PedirAsync(new
        {
            reto = "SumasHasta100",
            dominio = new[] { Dominio("suma-50-100-poco-sin-llevar", 0.97), Dominio("suma-50-100-poco-llevando", 0.96) },
        });

        Assert.Equal((1, "SeMantiene"), (nuevo.Nivel, nuevo.Cambio));
        Assert.Equal((3, "SeMantiene"), (conBase.Nivel, conBase.Cambio));
    }

    [Fact]
    public async Task Puntos_relampago_es_un_reto_como_los_demas()
    {
        var lote = await PedirAsync(new { reto = "PuntosRelampago", nivel = 3, cantidad = 4, recientes = Respuestas(3, 5, correcto: true) });

        Assert.Equal((4, "Sube"), (lote.Nivel, lote.Cambio));
        Assert.Equal("puntos-dos-grupos", Assert.Single(lote.Dominio).Habilidad);
        Assert.All(lote.Problemas, p => Assert.Equal(("Suma", 10, "SegundoTermino", p.B), (p.Operador, p.Resultado, p.Incognita, p.RespuestaCorrecta)));
    }

    [Fact]
    public async Task La_balanza_manda_tambien_la_cuenta_del_otro_lado()
    {
        var lote = await PedirAsync(new { reto = "Balanza", nivel = 3, cantidad = 4, recientes = Respuestas(3, 5, correcto: true) });

        Assert.Equal((4, "Sube", "balanza-llegar-a-10"), (lote.Nivel, lote.Cambio, Assert.Single(lote.Dominio).Habilidad));
        Assert.All(lote.Problemas, p =>
        {
            Assert.Equal(("Suma", p.Resultado), (p.OtroLado!.Operador, p.OtroLado.A + p.OtroLado.B));
            Assert.StartsWith($"{p.OtroLado.A} + {p.OtroLado.B} = ", p.Enunciado, StringComparison.Ordinal);
        });
    }

    [Fact]
    public async Task La_balanza_distingue_los_problemas_por_sus_dos_lados()
    {
        // Todas las de nivel 3 menos una: el motor tiene que encontrarla, y solo puede si mira el otro lado.
        var todas =
            from a in Enumerable.Range(2, 8)
            from b in Enumerable.Range(2, 8)
            where a + b > 10
            select new { a = 10, operador = "Suma", b = a + b - 10, incognita = "SegundoTermino", otroLado = new { a, operador = "Suma", b } };
        var evitar = todas.Where(p => p.otroLado is not { a: 2 }).Take(35).ToList();

        var salieron = new HashSet<OtroLadoLeido>();
        for (var i = 0; i < 5; i++)
        {
            var lote = await PedirAsync(new { reto = "Balanza", nivel = 3, cantidad = 1, evitar });
            salieron.Add(Assert.Single(lote.Problemas).OtroLado!);
        }

        Assert.Contains(new OtroLadoLeido(2, "Suma", 9), salieron);
    }

    [Fact]
    public async Task El_duelo_manda_las_dos_cartas_y_sube_mas_despacio()
    {
        var cinco = await PedirAsync(new { reto = "Duelo", nivel = 3, cantidad = 5, recientes = Respuestas(3, 5, correcto: true) });
        var ocho = await PedirAsync(new { reto = "Duelo", nivel = 3, cantidad = 5, recientes = Respuestas(3, 8, correcto: true) });

        Assert.Equal((3, "SeMantiene", "duelo-suma-y-numero"), (cinco.Nivel, cinco.Cambio, Assert.Single(cinco.Dominio).Habilidad));
        Assert.Equal((4, "Sube", "Abstracto"), (ocho.Nivel, ocho.Cambio, ocho.Apoyo));
        Assert.All([.. cinco.Problemas, .. ocho.Problemas], p =>
        {
            Assert.Equal("Signo", p.Incognita);
            Assert.Contains(" ? ", p.Enunciado, StringComparison.Ordinal);
            Assert.Equal(Math.Sign(p.Resultado - (p.OtroLado!.A + p.OtroLado.B)), p.RespuestaCorrecta == 2 ? -1 : p.RespuestaCorrecta);
        });
    }

    [Fact]
    public async Task La_maquina_es_un_reto_como_los_demas_y_da_mas_tiempo()
    {
        var lote = await PedirAsync(new { reto = "Maquina", nivel = 2, cantidad = 4, recientes = Respuestas(2, 5, correcto: true, tiempoMs: 10_000) });

        Assert.Equal((3, "Sube", "maquina-cambia-de-3-a-5"), (lote.Nivel, lote.Cambio, Assert.Single(lote.Dominio).Habilidad));
        Assert.All(lote.Problemas, p => Assert.Equal(("PrimerTermino", p.A), (p.Incognita, p.RespuestaCorrecta)));
    }

    [Fact]
    public async Task Los_demas_retos_no_mandan_el_otro_lado()
    {
        using var cliente = _api.CreateClient();
        using var respuesta = await cliente.PostAsJsonAsync(Ruta, new { reto = "Dobles", nivel = 1 }, TestContext.Current.CancellationToken);

        Assert.DoesNotContain("otroLado", await respuesta.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Una_habilidad_que_ya_no_existe_se_ignora()
    {
        var lote = await PedirAsync(new { reto = "Dobles", nivel = 1, dominio = new[] { Dominio("habilidad-retirada", 0.9) } });

        Assert.Equal(1, lote.Nivel);
        Assert.Empty(lote.Dominio);
    }

    [Theory]
    [InlineData("""{ "reto": "Dobles", "nivel": 9 }""")]
    [InlineData("""{ "nivel": 1 }""")]
    [InlineData("""{ "reto": "Dobles", "dominio": [{ "habilidad": "dobles-hasta-5", "probabilidad": 1.2, "respuestas": 3, "practicadaEn": "2026-12-22T17:00:00Z" }] }""")]
    [InlineData("""{ "reto": "Dobles", "dominio": [{ "habilidad": "Dobles hasta 5", "probabilidad": 0.5, "respuestas": 3, "practicadaEn": "2026-12-22T17:00:00Z" }] }""")]
    [InlineData("""{ "reto": "Dobles", "dominio": [{ "habilidad": "dobles-hasta-5", "probabilidad": 0.5, "respuestas": 0, "practicadaEn": "2026-12-22T17:00:00Z" }] }""")]
    [InlineData("""{ "reto": "Dobles", "dominio": [{ "habilidad": "dobles-hasta-5", "probabilidad": 0.5, "respuestas": 3 }] }""")]
    [InlineData("""{ "reto": "Dobles", "dominio": [null] }""")]
    [InlineData("""{ "reto": "Dobles", "nivel": 1, "recientes": [null] }""")]
    [InlineData("""{ "reto": "Dobles", "nivel": 1, "evitar": [null] }""")]
    [InlineData("""{ "reto": "Balanza", "nivel": 2, "evitar": [{ "a": 5, "operador": "Suma", "b": 2, "incognita": "SegundoTermino", "otroLado": { "a": -4, "operador": "Suma", "b": 3 } }] }""")]
    public async Task Unos_datos_no_validos_dan_400_y_no_un_error_del_servidor(string json)
    {
        using var cliente = _api.CreateClient();
        using var cuerpo = new StringContent(json, System.Text.Encoding.UTF8, "application/json");

        using var respuesta = await cliente.PostAsync(Ruta, cuerpo, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, respuesta.StatusCode);
    }

    // ── Configuración ──

    [Fact]
    public void Los_valores_de_appsettings_son_los_del_codigo()
    {
        var configuracion = _api.Services.GetRequiredService<IConfiguration>().GetRequiredSection("Bkt");

        Assert.Equal(typeof(ReglasBkt).GetProperties().Count(p => p.CanWrite), configuracion.GetChildren().Count());
        Assert.Equal(new ReglasBkt(), configuracion.Get<ReglasBkt>());
    }

    [Fact]
    public void Con_reglas_incoherentes_el_servicio_no_arranca()
    {
        using var mal = new WebApplicationFactory<Program>().WithWebHostBuilder(web => web.UseSetting("Bkt:UmbralDominada", "0.5"));

        Assert.ThrowsAny<Exception>(() => mal.CreateClient());
    }

    private async Task<Lote> PedirAsync(object solicitud)
    {
        using var cliente = _api.CreateClient();
        using var respuesta = await cliente.PostAsJsonAsync(Ruta, solicitud, TestContext.Current.CancellationToken);

        Assert.True(respuesta.IsSuccessStatusCode, await respuesta.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        return (await respuesta.Content.ReadFromJsonAsync<Lote>(TestContext.Current.CancellationToken))!;
    }

    private static object[] Respuestas(int nivel, int veces, bool correcto, int tiempoMs = 3000) =>
        [.. Enumerable.Repeat(new { nivel, correcto, tiempoMs }, veces)];

    private static object Dominio(string habilidad, double probabilidad) =>
        new { habilidad, probabilidad, respuestas = 8, practicadaEn = Ahora };

    // Lo que lee la tablet, con sus nombres: si el motor cambia uno, estas pruebas fallan.
    private sealed record Lote(int Nivel, string Cambio, IReadOnlyList<ProblemaLeido> Problemas, string Apoyo, IReadOnlyList<DominioLeido> Dominio);

    private sealed record ProblemaLeido(int A, string Operador, int B, int Resultado, string Incognita, int Nivel, string Enunciado, int RespuestaCorrecta, OtroLadoLeido? OtroLado = null);

    private sealed record OtroLadoLeido(int A, string Operador, int B);

    private sealed record DominioLeido(string Habilidad, double Probabilidad, int Respuestas, DateTimeOffset PracticadaEn);

    private sealed class RelojParado : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => Ahora;
    }
}
