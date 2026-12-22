using CalculoMental.Domain.Generacion;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Tests.Generacion;

public sealed class PoliticaDificultadTests
{
    private static readonly PoliticaDificultad Politica = new(new ReglasDificultad());
    private static readonly NivelDificultad Nivel1 = new(1);
    private static readonly NivelDificultad Nivel2 = new(2);
    private static readonly NivelDificultad NivelMaximo = new(NivelDificultad.Maximo);

    [Fact]
    public void Sube_con_cinco_aciertos_rapidos_seguidos()
    {
        var recientes = Repetir(5, Acierto(Nivel2));

        Assert.Equal(new NivelDificultad(3), Politica.SiguienteNivel(Nivel2, recientes));
    }

    [Fact]
    public void No_sube_si_algun_acierto_es_lento()
    {
        ResultadoReciente[] recientes = [.. Repetir(4, Acierto(Nivel2)), Acierto(Nivel2, segundos: 8)];

        Assert.Equal(Nivel2, Politica.SiguienteNivel(Nivel2, recientes));
    }

    [Theory]
    [InlineData(20, 5)]
    [InlineData(30, 8)]
    [InlineData(100, 8)]
    [InlineData(200, 12)]
    [InlineData(1000, 12)]
    public void Con_numeros_mayores_da_mas_tiempo_para_subir(int numeroMayor, int segundos)
    {
        var justoATiempo = Repetir(5, Acierto(Nivel2, segundos));
        var tarde = Repetir(5, Acierto(Nivel2, segundos + 0.1));

        Assert.Equal(new NivelDificultad(3), Politica.SiguienteNivel(Nivel2, justoATiempo, numeroMayor));
        Assert.Equal(Nivel2, Politica.SiguienteNivel(Nivel2, tarde, numeroMayor));
    }

    [Fact]
    public void No_sube_sin_suficientes_aciertos()
    {
        Assert.Equal(Nivel2, Politica.SiguienteNivel(Nivel2, Repetir(4, Acierto(Nivel2))));
    }

    [Fact]
    public void Baja_con_dos_fallos_entre_las_tres_ultimas_respuestas()
    {
        ResultadoReciente[] recientes = [Acierto(Nivel2), Acierto(Nivel2), Fallo(Nivel2), Acierto(Nivel2), Fallo(Nivel2)];

        Assert.Equal(Nivel1, Politica.SiguienteNivel(Nivel2, recientes));
    }

    [Fact]
    public void Un_fallo_aislado_no_baja_de_nivel()
    {
        ResultadoReciente[] recientes = [Acierto(Nivel2), Acierto(Nivel2), Acierto(Nivel2), Fallo(Nivel2)];

        Assert.Equal(Nivel2, Politica.SiguienteNivel(Nivel2, recientes));
    }

    [Fact]
    public void Solo_cuentan_las_respuestas_del_nivel_actual()
    {
        // Acaba de subir del 1 al 2: los aciertos del nivel 1 no le hacen subir otra vez.
        var recientes = Repetir(5, Acierto(Nivel1));

        Assert.Equal(Nivel2, Politica.SiguienteNivel(Nivel2, recientes));
    }

    [Fact]
    public void No_sale_de_los_limites_de_nivel()
    {
        Assert.Equal(NivelMaximo, Politica.SiguienteNivel(NivelMaximo, Repetir(5, Acierto(NivelMaximo))));
        Assert.Equal(Nivel1, Politica.SiguienteNivel(Nivel1, Repetir(3, Fallo(Nivel1))));
    }

    [Fact]
    public void Rechaza_reglas_incoherentes()
    {
        Assert.Throws<ArgumentException>(() =>
            new PoliticaDificultad(new ReglasDificultad { VentanaParaBajar = 2, FallosParaBajar = 3 }));
    }

    private static ResultadoReciente Acierto(NivelDificultad nivel, double segundos = 2) =>
        new(nivel, Correcto: true, TimeSpan.FromSeconds(segundos));

    private static ResultadoReciente Fallo(NivelDificultad nivel) =>
        new(nivel, Correcto: false, TimeSpan.FromSeconds(4));

    private static ResultadoReciente[] Repetir(int veces, ResultadoReciente resultado) =>
        Enumerable.Repeat(resultado, veces).ToArray();
}
