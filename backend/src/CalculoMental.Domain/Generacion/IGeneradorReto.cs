using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Generacion;

/// <summary>
/// Estrategia de generación de un tipo de reto. Añadir un reto nuevo es añadir una clase
/// que implemente esta interfaz, sin tocar el motor (principio abierto/cerrado).
/// </summary>
public interface IGeneradorReto
{
    /// <summary>Hasta aquí llegan los retos sin rango, y es lo que cabe en dos marcos de 10.</summary>
    const int NumeroMayorBase = 20;

    TipoReto Reto { get; }

    /// <summary>El número más grande que puede salir: con números grandes se da más tiempo para subir de nivel.</summary>
    int NumeroMayor => NumeroMayorBase;

    /// <param name="azar">Inyectado para que las pruebas sean reproducibles con una semilla fija.</param>
    Problema Generar(NivelDificultad nivel, Random azar);

    /// <summary>Si puede ir detrás de los anteriores, en orden. Para los retos en los que importa cómo se reparten los ejercicios.</summary>
    bool Encaja(HuellaProblema candidato, IReadOnlyList<HuellaProblema> anteriores) => true;
}
