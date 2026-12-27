using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Aprendizaje;

/// <summary>Una respuesta que el motor todavía no había contado.</summary>
/// <param name="Nivel">Nivel del problema.</param>
/// <param name="CorrectaALaPrimera">Si acertó a la primera.</param>
/// <param name="Tiempo">Lo que tardó.</param>
/// <param name="Cuando">Cuándo respondió, si se sabe: puede llevar días esperando en la tablet.</param>
public sealed record RespuestaNueva(NivelDificultad Nivel, bool CorrectaALaPrimera, TimeSpan Tiempo, DateTimeOffset? Cuando = null);

/// <summary>Qué practicar a continuación.</summary>
/// <param name="Nivel">Nivel de los siguientes problemas.</param>
/// <param name="Apoyo">Cuánto dibujo los acompaña.</param>
/// <param name="Actualizadas">Habilidades cuyo dominio ha cambiado; quien llama las guarda.</param>
public sealed record PlanPractica(NivelDificultad Nivel, NivelApoyoVisual Apoyo, IReadOnlyList<SkillMastery> Actualizadas);

/// <summary>
/// Cuenta las respuestas nuevas y decide el nivel y el apoyo visual a partir del dominio.
/// El nivel solo cambia si el niño acaba de practicarlo, y al bajar tiene que volver a demostrar el
/// anterior: así repasa de verdad antes de intentar otra vez el que se le resiste.
/// </summary>
public sealed class MotorAdaptativo(MotorBkt bkt)
{
    /// <param name="reto">Reto que se practica.</param>
    /// <param name="numeroMayor">El número más grande del reto.</param>
    /// <param name="nivel">Nivel en el que estaba, o null si nunca ha jugado a este reto.</param>
    /// <param name="nuevas">Respuestas sin contar, en orden. Cada una se cuenta una sola vez.</param>
    /// <param name="guardadas">Dominio conocido hasta ahora; las habilidades de otros retos se ignoran.</param>
    /// <param name="ahora">Momento actual.</param>
    public PlanPractica Planificar(
        TipoReto reto,
        int numeroMayor,
        NivelDificultad? nivel,
        IReadOnlyList<RespuestaNueva> nuevas,
        IReadOnlyList<SkillMastery> guardadas,
        DateTimeOffset ahora)
    {
        ArgumentNullException.ThrowIfNull(nuevas);
        ArgumentNullException.ThrowIfNull(guardadas);

        var dominio = new Dictionary<SkillId, SkillMastery>();
        foreach (var guardada in guardadas)
        {
            dominio[guardada.SkillId] = guardada;
        }

        var rapido = bkt.Reglas.TiempoRapido(reto, numeroMayor);
        var cambiadas = new HashSet<SkillId>();
        foreach (var respuesta in nuevas)
        {
            var estado = Estado(respuesta.Nivel);
            dominio[estado.SkillId] = bkt.Actualizar(
                estado, respuesta.CorrectaALaPrimera, respuesta.Tiempo, rapido, FechaDePractica(respuesta, estado, ahora));
            cambiadas.Add(estado.SkillId);

            if (!respuesta.CorrectaALaPrimera && respuesta.Nivel.Valor > NivelDificultad.Minimo)
            {
                RevisarElAnterior(respuesta.Nivel);
            }
        }

        var siguiente = nivel is null
            ? PrimeroSinDominar(NivelDificultad.Inicial)
            : SiguienteNivel(nivel, acabaDePracticarlo: nuevas.Any(r => r.Nivel == nivel));

        return new PlanPractica(siguiente, bkt.Apoyo(Estado(siguiente), numeroMayor), [.. cambiadas.Select(id => dominio[id])]);

        SkillMastery Estado(NivelDificultad n)
        {
            var id = CatalogoHabilidades.De(reto, n);
            return dominio.TryGetValue(id, out var estado) ? estado : bkt.Iniciar(id);
        }

        void RevisarElAnterior(NivelDificultad n)
        {
            var anterior = Estado(n.Bajar());
            if (bkt.SeLeResiste(Estado(n)) && anterior.Dominio > bkt.Reglas.TopeDelNivelAnterior)
            {
                dominio[anterior.SkillId] = anterior.ConTope(bkt.Reglas.TopeDelNivelAnterior);
                cambiadas.Add(anterior.SkillId);
            }
        }

        NivelDificultad SiguienteNivel(NivelDificultad actual, bool acabaDePracticarlo)
        {
            if (!acabaDePracticarlo)
            {
                return actual;
            }

            var estado = Estado(actual);
            return bkt.EstaDominada(estado) ? PrimeroSinDominar(actual.Subir())
                : bkt.SeLeResiste(estado) ? actual.Bajar()
                : actual;
        }

        NivelDificultad PrimeroSinDominar(NivelDificultad desde)
        {
            while (desde.Valor < NivelDificultad.Maximo && bkt.EstaDominada(Estado(desde)))
            {
                desde = desde.Subir();
            }

            return desde;
        }
    }

    /// <summary>
    /// Ni en el futuro, si el reloj de la tablet va adelantado, ni antes de la última práctica: una respuesta que
    /// esperó en la tablet puede contarse después de otras más recientes.
    /// </summary>
    private static DateTimeOffset FechaDePractica(RespuestaNueva respuesta, SkillMastery estado, DateTimeOffset ahora)
    {
        var cuando = respuesta.Cuando is { } fecha && fecha < ahora ? fecha : ahora;
        return estado.PracticadaEn is { } ultima && ultima > cuando ? ultima : cuando;
    }
}
