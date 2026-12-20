package com.travelling.memory.repository;

import com.travelling.memory.domain.Memory;
import com.travelling.memory.domain.Visibility;
import org.locationtech.jts.geom.Geometry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface MemoryRepository extends JpaRepository<Memory, UUID> {
    List<Memory> findByUserId(UUID userId);

    @Query("SELECT m FROM Memory m JOIN FETCH m.location l LEFT JOIN FETCH l.province WHERE m.user.id = :userId ORDER BY m.visitedAt DESC, m.createdAt DESC")
    List<Memory> findByUserIdWithLocationOrderByVisitedAtDesc(@Param("userId") UUID userId);

    List<Memory> findByVisibility(Visibility visibility);
    List<Memory> findByLocationId(UUID locationId);
    Optional<Memory> findByShareToken(String shareToken);

    @Query("SELECT m FROM Memory m JOIN FETCH m.location l WHERE within(l.coordinates, :bbox) = true AND m.visibility = :visibility")
    List<Memory> findWithinBoundingBoxAndVisibility(@Param("bbox") Geometry bbox, @Param("visibility") Visibility visibility);

    @Query(value = "SELECT m.* FROM memories m JOIN locations l ON m.location_id = l.id WHERE ST_Intersects(l.coordinates, ST_MakeEnvelope(:minLng, :minLat, :maxLng, :maxLat, 4326))", nativeQuery = true)
    List<Memory> findMemoriesInBoundingBox(@Param("minLng") double minLng, @Param("minLat") double minLat, @Param("maxLng") double maxLng, @Param("maxLat") double maxLat);

    @Query(value = "SELECT m.* FROM memories m JOIN locations l ON m.location_id = l.id WHERE ST_Intersects(l.coordinates, ST_MakeEnvelope(:minLng, :minLat, :maxLng, :maxLat, 4326)) AND (m.visibility = 'PUBLIC' OR m.user_id = :userId)", nativeQuery = true)
    List<Memory> findMemoriesInBoundingBoxForUser(@Param("minLng") double minLng, @Param("minLat") double minLat, @Param("maxLng") double maxLng, @Param("maxLat") double maxLat, @Param("userId") UUID userId);

    @Query(value = "SELECT m.* FROM memories m JOIN locations l ON m.location_id = l.id WHERE ST_Intersects(l.coordinates, ST_MakeEnvelope(:minLng, :minLat, :maxLng, :maxLat, 4326)) AND m.visibility = 'PUBLIC'", nativeQuery = true)
    List<Memory> findPublicMemoriesInBoundingBox(@Param("minLng") double minLng, @Param("minLat") double minLat, @Param("maxLng") double maxLng, @Param("maxLat") double maxLat);

    @Query("SELECT l.province.id, COUNT(m) FROM Memory m JOIN m.location l WHERE m.visibility = com.travelling.memory.domain.Visibility.PUBLIC AND l.province IS NOT NULL GROUP BY l.province.id")
    List<Object[]> countPublicMemoriesGroupedByProvince();

    @Query("SELECT l.province.id, COUNT(m) FROM Memory m JOIN m.location l WHERE m.visibility = com.travelling.memory.domain.Visibility.PUBLIC AND l.province IS NOT NULL AND m.createdAt >= :since GROUP BY l.province.id")
    List<Object[]> countRecentPublicMemoriesGroupedByProvince(@Param("since") LocalDateTime since);

    @Query(value = """
            SELECT DISTINCT ON (l.province_id)
                l.province_id,
                COALESCE(NULLIF(med.thumbnail_key, ''), med.storage_key) AS cover_key
            FROM memories m
            JOIN locations l ON m.location_id = l.id
            JOIN media med ON med.memory_id = m.id
            WHERE m.visibility = 'PUBLIC'
              AND l.province_id IS NOT NULL
              AND COALESCE(NULLIF(med.thumbnail_key, ''), med.storage_key) IS NOT NULL
            ORDER BY l.province_id, m.created_at DESC, med.order_index ASC
            """, nativeQuery = true)
    List<Object[]> findLatestPublicCoverKeysGroupedByProvince();
}
